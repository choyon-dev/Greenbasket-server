import { Router, type RequestHandler } from 'express';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { getCurrentUser, requireRole } from '../auth/authenticate.js';
import type { Services } from '../integrations/services.js';
import type { Notifier } from '../notifications/notifier.js';
import { getSettings } from '../settings/settings.service.js';
import { prepareCheckout, toQuote } from './checkout.service.js';
import { cancelOwnOrder } from './order-lifecycle.service.js';
import { describeOrder, findOrders, getCustomerOrder } from './order-query.service.js';
import { toOrderSummary } from './order.mapper.js';
import {
  customerCancelSchema,
  customerOrderQuerySchema,
  placeOrderHeadersSchema,
  placeOrderSchema,
} from './order.schema.js';
import { placeOrder } from './place-order.service.js';

interface OrdersRouterOptions {
  authenticate: RequestHandler;
  services: Services;
  notifier: Notifier;
}

export function createOrdersRouter({
  authenticate,
  services,
  notifier,
}: OrdersRouterOptions): Router {
  const router = Router();

  router.use(authenticate, requireRole('customer'));

  router.post('/quote', async (req, res) => {
    const checkout = await prepareCheckout(getCurrentUser(req)._id, await getSettings());
    sendData(res, toQuote(checkout));
  });

  router.post('/', createRateLimiter({ windowMinutes: 15, limit: 20 }), async (req, res) => {
    const { idempotencyKey } = placeOrderHeadersSchema.parse(req.headers);
    const input = placeOrderSchema.parse(req.body);
    const paymentGateway = await services.getPaymentGateway();
    const { order, isNew } = await placeOrder(
      getCurrentUser(req),
      input,
      idempotencyKey,
      paymentGateway?.limits,
    );
    if (isNew) {
      notifier.orderChanged(order._id);
      notifier.stockTaken(order.items.map(({ productId }) => productId));
    }
    sendData(res, await describeOrder(order), isNew ? 201 : 200);
  });

  router.get('/my', async (req, res) => {
    const { status, ...request } = customerOrderQuerySchema.parse(req.query);
    const filter = { customerId: getCurrentUser(req)._id, ...(status && { status }) };
    const { items, totalItems } = await findOrders(filter, request);
    sendPage(res, request, { items: items.map(toOrderSummary), totalItems });
  });

  router.get('/:id', async (req, res) => {
    const order = await getCustomerOrder(parseIdParam(req), getCurrentUser(req)._id);
    sendData(res, await describeOrder(order));
  });

  router.post('/:id/cancel', async (req, res) => {
    const id = parseIdParam(req);
    // The reason is optional, so the request may have no body.
    const { reason = null } = customerCancelSchema.parse(req.body ?? {});
    const order = await cancelOwnOrder(id, getCurrentUser(req)._id, reason);
    notifier.orderChanged(order._id);
    sendData(res, await describeOrder(order));
  });

  return router;
}
