import mongoose, { type QueryFilter, type Types } from 'mongoose';
import { AppError, notFound } from '../../shared/errors/app-error.js';
import { getSkip, type Page } from '../../shared/http/pagination.js';
import { createSearchFilter } from '../../shared/text/search.js';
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

function invalidField(field: string, message: string): AppError {
  return new AppError(400, 'VALIDATION_ERROR', 'Please check the submitted values.', [
    { field, message },
  ]);
}

function assertValidPrices({
  regularPrice,
  sellingPrice,
}: Pick<Product, 'regularPrice' | 'sellingPrice'>): void {
  if (sellingPrice > regularPrice) {
    throw invalidField('sellingPrice', 'The selling price cannot be above the regular price.');
  }
}

async function assertCategoryExists(categoryId: string): Promise<void> {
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
      .sort({ createdAt: -1, _id: -1 })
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
  { stock, ...input }: CreateProductInput,
  actorId: Types.ObjectId | null,
): Promise<ProductDocument> {
  assertValidPrices(input);
  await assertCategoryExists(input.categoryId);

  const product = {
    ...input,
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
  { isArchived, ...changes }: UpdateProductInput,
): Promise<ProductDocument> {
  const product = await getProductForAdmin(id);
  if (changes.categoryId) await assertCategoryExists(changes.categoryId);

  product.set(changes);
  if (isArchived === false) product.archivedAt = null;

  // Checked after merging, because a request may contain only one of the two prices.
  assertValidPrices(product);
  return product.save();
}

/** Products are never removed, because orders and stock records refer to them. */
export async function archiveProduct(id: string): Promise<ProductDocument> {
  const product = await getProductForAdmin(id);
  product.archivedAt ??= new Date();
  return product.save();
}
