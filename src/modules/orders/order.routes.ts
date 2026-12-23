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
  quoteSchema,
} from './order.schema.js';
import { canPayOnline, placeOrder } from './place-order.service.js';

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

  // Counts only refused codes, so that nobody can try out many of them.
  const limitCouponGuesses = createRateLimiter({
    windowMinutes: 15,
    limit: 20,
    skip: (req) => !(req.body as { couponCode?: unknown } | undefined)?.couponCode,
    skipSuccessfulRequests: true,
  });

  router.post('/quote', limitCouponGuesses, async (req, res) => {
    const { couponCode } = quoteSchema.parse(req.body ?? {});
    const settings = await getSettings();
    const [checkout, paymentGateway] = await Promise.all([
      prepareCheckout(getCurrentUser(req)._id, settings, couponCode),
      services.getPaymentGateway(),
    ]);
    sendData(res, {
      ...toQuote(checkout),
      // So checkout offers card payment only when the provider takes this total.
      canPayOnline:
        settings.acceptsCardPayment &&
        canPayOnline(checkout.totals.grandTotal, paymentGateway?.limits),
    });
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
