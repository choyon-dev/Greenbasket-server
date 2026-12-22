import { model, Schema, type Types } from 'mongoose';

/** A product that a customer saved for later. */
export interface WishlistItem {
  customerId: Types.ObjectId;
  productId: Types.ObjectId;
  createdAt: Date;
}

const wishlistItemSchema = new Schema<WishlistItem>(
  {
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// One entry per product, and the newest first in the list of a customer.
wishlistItemSchema.index({ customerId: 1, productId: 1 }, { unique: true });
wishlistItemSchema.index({ customerId: 1, createdAt: -1 });

export const WishlistItemModel = model<WishlistItem>(
  'WishlistItem',
  wishlistItemSchema,
  'wishlistItems',
);
