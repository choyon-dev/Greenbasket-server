import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { sendData } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { objectIdSchema } from '../../shared/validation/common-schemas.js';
import { getCurrentUser, requireRole } from '../auth/authenticate.js';
import {
  listWishlist,
  listWishlistIds,
  removeProduct,
  saveProduct,
} from './wishlist.service.js';

const paramsSchema = z.object({ productId: objectIdSchema });

/** The saved products of the signed-in customer. */
export function createWishlistRouter(authenticate: RequestHandler): Router {
  const router = Router();
  const limitChanges = createRateLimiter({ windowMinutes: 15, limit: 120 });

  router.use(authenticate, requireRole('customer'));

  router.get('/', async (req, res) => {
    sendData(res, await listWishlist(getCurrentUser(req)._id));
  });

  /** Only the IDs, so every heart in the shop can show its state with one request. */
  router.get('/ids', async (req, res) => {
    sendData(res, await listWishlistIds(getCurrentUser(req)._id));
  });

  router.put('/:productId', limitChanges, async (req, res) => {
    const { productId } = paramsSchema.parse(req.params);
    await saveProduct(getCurrentUser(req)._id, productId);
    res.status(204).end();
  });

  router.delete('/:productId', limitChanges, async (req, res) => {
    const { productId } = paramsSchema.parse(req.params);
    await removeProduct(getCurrentUser(req)._id, productId);
    res.status(204).end();
  });

  return router;
}
