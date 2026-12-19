import { isObjectIdOrHexString, type QueryFilter } from 'mongoose';
import { notFound } from '../../shared/errors/app-error.js';
import { getSkip, type Page } from '../../shared/http/pagination.js';
import { createSearchFilter } from '../../shared/text/search.js';
import { CategoryModel } from '../categories/category.model.js';
import { createCurrentPriceExpression } from './current-price.js';
import { ProductModel, type Product, type ProductDocument } from './product.model.js';
import type { ProductQuery } from './product.schema.js';

const MAX_RELATED_PRODUCTS = 4;

/** The ID breaks ties, so that no product is repeated or skipped between pages. */
const SORT_ORDERS: Record<ProductQuery['sort'], Record<string, 1 | -1>> = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { currentPrice: 1, _id: 1 },
  price_desc: { currentPrice: -1, _id: -1 },
};

/**
 * The one definition of what customers may see: published, active, not archived, and in an active
 * category. Every customer-facing query must start from this filter.
 */
export async function getVisibleProductFilter(
  categorySlug?: string,
): Promise<QueryFilter<Product>> {
  const categories = await CategoryModel.find({
    isActive: true,
    ...(categorySlug !== undefined && { slug: categorySlug }),
  }).select('_id');
  return {
    isPublished: true,
    isActive: true,
    archivedAt: null,
    categoryId: { $in: categories.map(({ _id }) => _id) },
  };
}

/** Products with a lower price at this moment. */
export function getDiscountedFilter(now = new Date()): QueryFilter<Product> {
  return { $expr: { $lt: [createCurrentPriceExpression(now), '$regularPrice'] } };
}

function getPriceFilters({ minPrice, maxPrice }: ProductQuery, now: Date): QueryFilter<Product>[] {
  const price = createCurrentPriceExpression(now);
  return [
    ...(minPrice === undefined ? [] : [{ $expr: { $gte: [price, minPrice] } }]),
    ...(maxPrice === undefined ? [] : [{ $expr: { $lte: [price, maxPrice] } }]),
  ];
}

export async function listProducts(query: ProductQuery): Promise<Page<ProductDocument>> {
  const now = new Date();
  const filter: QueryFilter<Product> = {
    $and: [
      await getVisibleProductFilter(query.category),
      createSearchFilter<Product>(query.search, ['name', 'description']),
      ...getPriceFilters(query, now),
      ...(query.inStock ? [{ stock: { $gt: 0 } }] : []),
      ...(query.discounted ? [getDiscountedFilter(now)] : []),
    ],
  };

  const [items, totalItems] = await Promise.all([
    // An aggregation, because the current price is worked out and cannot be sorted by `find`.
    ProductModel.aggregate<Product>([
      { $match: filter },
      { $set: { currentPrice: createCurrentPriceExpression(now) } },
      { $sort: SORT_ORDERS[query.sort] },
      { $skip: getSkip(query) },
      { $limit: query.limit },
      { $unset: 'currentPrice' },
    ]),
    ProductModel.countDocuments(filter),
  ]);
  return { items: items.map((item) => ProductModel.hydrate(item)), totalItems };
}

/** The newest products that customers may see and that match the filter. */
export async function listNewestProducts(
  filter: QueryFilter<Product>,
  limit: number,
): Promise<ProductDocument[]> {
  return ProductModel.find({ $and: [await getVisibleProductFilter(), filter] })
    .sort(SORT_ORDERS.newest)
    .limit(limit);
}

/** The products that customers may see, in the order of the IDs. The others are left out. */
export async function findVisibleProducts(ids: string[]): Promise<ProductDocument[]> {
  const products = await ProductModel.find({
    $and: [await getVisibleProductFilter(), { _id: { $in: ids } }],
  });
  const productsById = new Map(products.map((product) => [product.id, product]));
  return ids.flatMap((id) => productsById.get(id) ?? []);
}

/** Finds a product by the name in its address, or by its ID. */
export async function getVisibleProduct(slugOrId: string): Promise<ProductDocument> {
  const visible = await getVisibleProductFilter();
  const product =
    (await ProductModel.findOne({ ...visible, slug: slugOrId })) ??
    (isObjectIdOrHexString(slugOrId)
      ? await ProductModel.findOne({ ...visible, _id: slugOrId })
      : null);
  if (!product) throw notFound('This product is not available.');
  return product;
}

export async function getProductWithRelated(slugOrId: string) {
  const product = await getVisibleProduct(slugOrId);
  const related = await ProductModel.find({
    ...(await getVisibleProductFilter()),
    categoryId: product.categoryId,
    _id: { $ne: product._id },
    stock: { $gt: 0 },
  })
    .sort(SORT_ORDERS.newest)
    .limit(MAX_RELATED_PRODUCTS);

  return { product, related };
}
