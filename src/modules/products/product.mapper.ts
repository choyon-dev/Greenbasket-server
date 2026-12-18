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

export function toPublicProduct(product: ProductDocument) {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    categoryId: product.categoryId.toString(),
    images: product.images.map(({ url, alt }) => ({ url, alt })),
    unit: product.unit,
    regularPrice: product.regularPrice,
    sellingPrice: product.sellingPrice,
    discountPercent: getDiscountPercent(product),
    stock: product.stock,
    stockStatus: getStockStatus(product),
  };
}

export function toAdminProduct(product: ProductDocument) {
  return {
    ...toPublicProduct(product),
    sku: product.sku,
    lowStockThreshold: product.lowStockThreshold,
    isPublished: product.isPublished,
    isActive: product.isActive,
    isArchived: product.archivedAt !== null,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}
