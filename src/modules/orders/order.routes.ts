import { Router, type RequestHandler } from 'express';
import { sendData } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { getCurrentUser, requireRole } from '../auth/authenticate.js';
import { getSettings } from '../settings/settings.service.js';
import { prepareCheckout, toQuote } from './checkout.service.js';
import { toOrderDetails } from './order.mapper.js';
import { placeOrderHeadersSchema, placeOrderSchema } from './order.schema.js';
import { placeOrder } from './place-order.service.js';

export function createOrdersRouter(authenticate: RequestHandler): Router {
  const router = Router();

  router.use(authenticate, requireRole('customer'));

  router.post('/quote', async (req, res) => {
    const checkout = await prepareCheckout(getCurrentUser(req)._id, await getSettings());
    sendData(res, toQuote(checkout));
  });

  router.post('/', createRateLimiter({ windowMinutes: 15, limit: 20 }), async (req, res) => {
    const { idempotencyKey } = placeOrderHeadersSchema.parse(req.headers);
    const input = placeOrderSchema.parse(req.body);
    const { order, isNew } = await placeOrder(getCurrentUser(req), input, idempotencyKey);
    sendData(res, toOrderDetails(order), isNew ? 201 : 200);
  });

  return router;
}
