import { Router, type RequestHandler } from 'express';
import { sendData } from '../../shared/http/responses.js';
import { getCurrentUser, requireRole } from '../auth/authenticate.js';
import { getSettings } from '../settings/settings.service.js';
import {
  cartItemParamsSchema,
  cartItemSchema,
  guestCartSchema,
  updateCartItemSchema,
} from './cart.schema.js';
import {
  addCartItem,
  clearCart,
  getCartLines,
  mergeGuestCart,
  previewGuestCart,
  removeCartItem,
  setCartItemQuantity,
  toCart,
  type CartLine,
} from './cart.service.js';

/** Read for every answer, so a new delivery charge shows at once. */
const priceCart = async (lines: CartLine[]) => toCart(lines, await getSettings());

/** Every change returns the complete, current cart. */
export function createCartRouter(authenticate: RequestHandler): Router {
  const router = Router();

  // Before the login check, because guests have a cart too.
  router.post('/preview', async (req, res) => {
    const { items } = guestCartSchema.parse(req.body);
    const { lines, missingProductIds } = await previewGuestCart(items);
    sendData(res, { cart: await priceCart(lines), missingProductIds });
  });

  router.use(authenticate, requireRole('customer'));

  router.get('/', async (req, res) => {
    sendData(res, await priceCart(await getCartLines(getCurrentUser(req)._id)));
  });

  router.delete('/', async (req, res) => {
    sendData(res, await priceCart(await clearCart(getCurrentUser(req)._id)));
  });

  router.post('/items', async (req, res) => {
    const input = cartItemSchema.parse(req.body);
    sendData(res, await priceCart(await addCartItem(getCurrentUser(req)._id, input)));
  });

  router.patch('/items/:productId', async (req, res) => {
    const { productId } = cartItemParamsSchema.parse(req.params);
    const { quantity } = updateCartItemSchema.parse(req.body);
    const lines = await setCartItemQuantity(getCurrentUser(req)._id, { productId, quantity });
    sendData(res, await priceCart(lines));
  });

  router.delete('/items/:productId', async (req, res) => {
    const { productId } = cartItemParamsSchema.parse(req.params);
    sendData(res, await priceCart(await removeCartItem(getCurrentUser(req)._id, productId)));
  });

  router.post('/merge', async (req, res) => {
    const { items } = guestCartSchema.parse(req.body);
    const { lines, skippedProductIds } = await mergeGuestCart(getCurrentUser(req)._id, items);
    sendData(res, { cart: await priceCart(lines), skippedProductIds });
  });

  return router;
}
