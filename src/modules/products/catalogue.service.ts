import { isObjectIdOrHexString, type QueryFilter, type SortOrder } from 'mongoose';
import { notFound } from '../../shared/errors/app-error.js';
import { getSkip, type Page } from '../../shared/http/pagination.js';
import { createSearchFilter } from '../../shared/text/search.js';
import { CategoryModel } from '../categories/category.model.js';
import { ProductModel, type Product, type ProductDocument } from './product.model.js';
import type { ProductQuery } from './product.schema.js';

const MAX_RELATED_PRODUCTS = 4;

/** The ID breaks ties, so that no product is repeated or skipped between pages. */
const SORT_ORDERS: Record<ProductQuery['sort'], Record<string, SortOrder>> = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { sellingPrice: 1, _id: 1 },
  price_desc: { sellingPrice: -1, _id: -1 },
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

function getPriceFilter({ minPrice, maxPrice }: ProductQuery): QueryFilter<Product> {
  if (minPrice === undefined && maxPrice === undefined) return {};
  return {
    sellingPrice: {
      ...(minPrice !== undefined && { $gte: minPrice }),
      ...(maxPrice !== undefined && { $lte: maxPrice }),
    },
  };
}

export async function listProducts(query: ProductQuery): Promise<Page<ProductDocument>> {
  const filter: QueryFilter<Product> = {
    ...(await getVisibleProductFilter(query.category)),
    ...createSearchFilter<Product>(query.search, ['name', 'description']),
    ...getPriceFilter(query),
    ...(query.inStock && { stock: { $gt: 0 } }),
    ...(query.discounted && { $expr: { $lt: ['$sellingPrice', '$regularPrice'] } }),
  };

  const [items, totalItems] = await Promise.all([
    ProductModel.find(filter).sort(SORT_ORDERS[query.sort]).skip(getSkip(query)).limit(query.limit),
    ProductModel.countDocuments(filter),
  ]);
  return { items, totalItems };
}

export async function getProductWithRelated(slugOrId: string) {
  const visible = await getVisibleProductFilter();

  const product =
    (await ProductModel.findOne({ ...visible, slug: slugOrId })) ??
    (isObjectIdOrHexString(slugOrId)
      ? await ProductModel.findOne({ ...visible, _id: slugOrId })
      : null);
  if (!product) throw notFound('This product is not available.');

  const related = await ProductModel.find({
    ...visible,
    categoryId: product.categoryId,
    _id: { $ne: product._id },
    stock: { $gt: 0 },
  })
    .sort(SORT_ORDERS.newest)
    .limit(MAX_RELATED_PRODUCTS);

  return { product, related };
}
