import mongoose, { type QueryFilter, type SortOrder, type Types } from 'mongoose';
import { invalidField, notFound } from '../../shared/errors/app-error.js';
import { getSkip, type Page } from '../../shared/http/pagination.js';
import { createSearchFilter } from '../../shared/text/search.js';
import { startOfDhakaDay } from '../../shared/time/dhaka-time.js';
import { endOfDhakaDay } from '../../shared/time/period.js';
import { generateSlug } from '../../shared/validation/common-schemas.js';
import { CategoryModel } from '../categories/category.model.js';
import { changeStock } from '../inventory/inventory.service.js';
import { getSettings } from '../settings/settings.service.js';
import type { StockStatus } from './product.mapper.js';
import { ProductModel, type Product, type ProductDocument } from './product.model.js';
import type {
  AdminProductQuery,
  CreateProductInput,
  UpdateProductInput,
} from './product.schema.js';

function assertValidPrices({
  regularPrice,
  sellingPrice,
}: Pick<Product, 'regularPrice' | 'sellingPrice'>): void {
  if (sellingPrice > regularPrice) {
    throw invalidField('sellingPrice', 'The selling price cannot be above the regular price.');
  }
}

/** The days of the request as the moments that are stored. */
function toOfferPeriod({
  offerFrom,
  offerUntil,
}: Pick<UpdateProductInput, 'offerFrom' | 'offerUntil'>) {
  return {
    ...(offerFrom !== undefined && {
      offerStartsAt: offerFrom ? startOfDhakaDay(offerFrom) : null,
    }),
    ...(offerUntil !== undefined && { offerEndsAt: offerUntil ? endOfDhakaDay(offerUntil) : null }),
  };
}

function assertValidOffer({
  offerStartsAt,
  offerEndsAt,
}: Partial<Pick<Product, 'offerStartsAt' | 'offerEndsAt'>>): void {
  if (offerStartsAt && offerEndsAt && offerStartsAt >= offerEndsAt) {
    throw invalidField('offerUntil', 'The offer cannot end before it starts.');
  }
}

export async function assertCategoryExists(categoryId: string): Promise<void> {
  if (!(await CategoryModel.exists({ _id: categoryId }))) {
    throw invalidField('categoryId', 'This category does not exist.');
  }
}

/** The same rules as `getStockStatus`, written as database filters. */
const STOCK_FILTERS: Record<StockStatus | 'needs_restock', QueryFilter<Product>> = {
  out_of_stock: { stock: 0 },
  low_stock: { stock: { $gt: 0 }, $expr: { $lte: ['$stock', '$lowStockThreshold'] } },
  in_stock: { $expr: { $gt: ['$stock', '$lowStockThreshold'] } },
  needs_restock: { $expr: { $lte: ['$stock', '$lowStockThreshold'] } },
};

const ADMIN_SORT_ORDERS: Record<AdminProductQuery['sort'], Record<string, SortOrder>> = {
  newest: { createdAt: -1, _id: -1 },
  name: { name: 1, _id: 1 },
  price_asc: { sellingPrice: 1, _id: 1 },
  price_desc: { sellingPrice: -1, _id: -1 },
  stock_asc: { stock: 1, _id: 1 },
  stock_desc: { stock: -1, _id: -1 },
};

export async function listProductsForAdmin(
  query: AdminProductQuery,
): Promise<Page<ProductDocument>> {
  const filter: QueryFilter<Product> = {
    archivedAt: query.isArchived ? { $ne: null } : null,
    ...createSearchFilter<Product>(query.search, ['name', 'sku']),
    ...(query.categoryId && { categoryId: query.categoryId }),
    ...(query.stockStatus && STOCK_FILTERS[query.stockStatus]),
  };

  const [items, totalItems] = await Promise.all([
    ProductModel.find(filter)
      .sort(ADMIN_SORT_ORDERS[query.sort])
      // Small and capital letters belong together in a sorted list.
      .collation({ locale: 'en' })
      .skip(getSkip(query))
      .limit(query.limit),
    ProductModel.countDocuments(filter),
  ]);
  return { items, totalItems };
}

export async function getProductForAdmin(id: string): Promise<ProductDocument> {
  const product = await ProductModel.findById(id);
  if (!product) throw notFound('This product does not exist.');
  return product;
}

/** `actorId` is null when a script creates the product. */
export async function createProduct(
  { stock, offerFrom, offerUntil, ...input }: CreateProductInput,
  actorId: Types.ObjectId | null,
): Promise<ProductDocument> {
  const offer = toOfferPeriod({ offerFrom, offerUntil });
  assertValidPrices(input);
  assertValidOffer(offer);
  await assertCategoryExists(input.categoryId);

  const product = {
    ...input,
    ...offer,
    slug: input.slug ?? generateSlug(`${input.name} ${input.unit}`),
    lowStockThreshold: input.lowStockThreshold ?? (await getSettings()).defaultLowStockThreshold,
  };

  return mongoose.connection.transaction(async (session) => {
    const created = await new ProductModel(product).save({ session });
    if (stock === 0) return created;
    return changeStock(
      { productId: created._id, change: stock, reason: 'initial', actorId },
      session,
    );
  });
}

export async function updateProduct(
  id: string,
  { isArchived, offerFrom, offerUntil, ...changes }: UpdateProductInput,
): Promise<ProductDocument> {
  const product = await getProductForAdmin(id);
  if (changes.categoryId) await assertCategoryExists(changes.categoryId);

  product.set({ ...changes, ...toOfferPeriod({ offerFrom, offerUntil }) });
  if (isArchived === false) product.archivedAt = null;

  // Checked after merging, because a request may contain only one of the two prices or days.
  assertValidPrices(product);
  assertValidOffer(product);
  if (product.stock > product.lowStockThreshold) product.lowStockNotifiedAt = null;
  return product.save();
}

/** Products are never removed, because orders and stock records refer to them. */
export async function archiveProduct(id: string): Promise<ProductDocument> {
  const product = await getProductForAdmin(id);
  product.archivedAt ??= new Date();
  return product.save();
}
