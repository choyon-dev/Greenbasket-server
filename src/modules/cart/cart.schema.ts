import { z } from 'zod';
import { objectIdSchema } from '../../shared/validation/common-schemas.js';

export const MAX_CART_ITEMS = 50;

const quantitySchema = z.int().min(1, 'The quantity must be at least 1.').max(1000);

export const cartItemSchema = z.strictObject({
  productId: objectIdSchema,
  quantity: quantitySchema,
});

export const updateCartItemSchema = z.strictObject({ quantity: quantitySchema });

export const mergeCartSchema = z.strictObject({
  items: z.array(cartItemSchema).max(MAX_CART_ITEMS),
});

export const cartItemParamsSchema = z.object({ productId: objectIdSchema });

export type CartItemInput = z.infer<typeof cartItemSchema>;
