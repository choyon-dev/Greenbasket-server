import { toDhakaDay } from '../../shared/time/dhaka-time.js';
import { getLastDay } from '../../shared/time/period.js';
import { getCurrentPrice } from './current-price.js';
import type { Product, ProductDocument } from './product.model.js';

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

type PriceFields = Pick<Product, 'regularPrice' | 'sellingPrice'>;
type StockFields = Pick<Product, 'stock' | 'lowStockThreshold'>;

/** Calculated from the prices and rounded down, so a discount is never overstated. */
export function getDiscountPercent({ regularPrice, sellingPrice }: PriceFields): number {
  return Math.floor(((regularPrice - sellingPrice) * 100) / regularPrice);
}

export function getStockStatus({ stock, lowStockThreshold }: StockFields): StockStatus {
  if (stock === 0) return 'out_of_stock';
  return stock <= lowStockThreshold ? 'low_stock' : 'in_stock';
}

/** `sellingPrice` is what the customer pays now, also before and after an offer. */
export function toPublicProduct(product: ProductDocument) {
  const { regularPrice, offerEndsAt } = product;
  const sellingPrice = getCurrentPrice(product, new Date());
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    shortDescription: product.shortDescription,
    description: product.description,
    categoryId: product.categoryId.toString(),
    images: product.images.map(({ url, alt }) => ({ url, alt })),
    cutoutUrl: product.cutoutUrl,
    unit: product.unit,
    regularPrice,
    sellingPrice,
    discountPercent: getDiscountPercent({ regularPrice, sellingPrice }),
    /** The last day of a running offer. */
    offerUntil: sellingPrice < regularPrice && offerEndsAt ? getLastDay(offerEndsAt) : null,
    stock: product.stock,
    stockStatus: getStockStatus(product),
    ratingAverage: product.ratingAverage,
    ratingCount: product.ratingCount,
  };
}

export function toAdminProduct(product: ProductDocument) {
  const { offerStartsAt, offerEndsAt } = product;
  const { sellingPrice: currentPrice, ...publicFields } = toPublicProduct(product);
  return {
    ...publicFields,
    sellingPrice: product.sellingPrice,
    currentPrice,
    offerFrom: offerStartsAt && toDhakaDay(offerStartsAt),
    offerUntil: offerEndsAt && getLastDay(offerEndsAt),
    sku: product.sku,
    lowStockThreshold: product.lowStockThreshold,
    isPublished: product.isPublished,
    isActive: product.isActive,
    isArchived: product.archivedAt !== null,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}
