import type { Types } from 'mongoose';
import { conflict } from '../../shared/errors/app-error.js';
import { findVisibleProducts, getVisibleProduct } from '../products/catalogue.service.js';
import { toPublicProduct } from '../products/product.mapper.js';
import { WishlistItemModel } from './wishlist.model.js';

export const MAX_WISHLIST_ITEMS = 200;

/**
 * The saved products that can still be bought, newest first. Products that left the shop stay
 * saved and come back when they return.
 */
export async function listWishlist(customerId: Types.ObjectId) {
  const items = await WishlistItemModel.find({ customerId }).sort({ createdAt: -1 });
  const products = await findVisibleProducts(items.map(({ productId }) => productId.toString()));
  return products.map(toPublicProduct);
}

export async function listWishlistIds(customerId: Types.ObjectId): Promise<string[]> {
  const items = await WishlistItemModel.find({ customerId }, { productId: 1 });
  return items.map(({ productId }) => productId.toString());
}

/** Saving a product twice keeps one entry. */
export async function saveProduct(customerId: Types.ObjectId, productId: string): Promise<void> {
  const product = await getVisibleProduct(productId);
  if ((await WishlistItemModel.countDocuments({ customerId })) >= MAX_WISHLIST_ITEMS) {
    throw conflict(
      `You can save up to ${MAX_WISHLIST_ITEMS} products. Remove some first.`,
      'WISHLIST_FULL',
    );
  }
  await WishlistItemModel.updateOne(
    { customerId, productId: product._id },
    { $setOnInsert: { customerId, productId: product._id } },
    { upsert: true },
  );
}

export async function removeProduct(customerId: Types.ObjectId, productId: string): Promise<void> {
  await WishlistItemModel.deleteOne({ customerId, productId });
}
