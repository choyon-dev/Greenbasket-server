import type { Types } from 'mongoose';
import { model, Schema, type HydratedDocument } from 'mongoose';

export interface ProductImage {
  url: string;
  alt: string;
}

export interface Product {
  name: string;
  slug: string;
  /** One or two sentences for the top of the product page and for search engines. */
  shortDescription: string | null;
  description: string;
  categoryId: Types.ObjectId;
  images: ProductImage[];
  /** The product without a background, for the groceries around the bag. */
  cutoutUrl: string | null;
  sku: string | null;
  unit: string;
  /** Prices are whole paisa. */
  regularPrice: number;
  sellingPrice: number;
  /** The selling price counts only in this period. Null means that this side is open. */
  offerStartsAt: Date | null;
  offerEndsAt: Date | null;
  /** Changed only through the inventory service, never by editing the product. */
  stock: number;
  lowStockThreshold: number;
  /** Set when the store was told that the stock is low, until there is enough again. */
  lowStockNotifiedAt: Date | null;
  /** From approved reviews, with one decimal. Null without reviews. */
  ratingAverage: number | null;
  ratingCount: number;
  isPublished: boolean;
  isActive: boolean;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type ProductDocument = HydratedDocument<Product>;

const productSchema = new Schema<Product>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    shortDescription: { type: String, default: null, trim: true },
    description: { type: String, required: true, trim: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    images: { type: [{ _id: false, url: String, alt: String }], default: [] },
    cutoutUrl: { type: String, default: null },
    sku: { type: String, default: null },
    unit: { type: String, required: true, trim: true },
    regularPrice: { type: Number, required: true, min: 1 },
    sellingPrice: { type: Number, required: true, min: 1 },
    offerStartsAt: { type: Date, default: null },
    offerEndsAt: { type: Date, default: null },
    stock: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, required: true, min: 0 },
    lowStockNotifiedAt: { type: Date, default: null },
    ratingAverage: { type: Number, default: null },
    ratingCount: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    archivedAt: { type: Date, default: null },
  },
  // Two simultaneous edits could each be valid but break the price rule together.
  { timestamps: true, optimisticConcurrency: true },
);

productSchema.index(
  { sku: 1 },
  { unique: true, partialFilterExpression: { sku: { $type: 'string' } } },
);
productSchema.index({ categoryId: 1, createdAt: -1 });
productSchema.index({ sellingPrice: 1 });
productSchema.index({ createdAt: -1 });

export const ProductModel = model<Product>('Product', productSchema);
