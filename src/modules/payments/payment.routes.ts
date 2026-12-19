import express, { Router, type RequestHandler } from 'express';
import type { Logger } from '../../config/logger.js';
import { AppError } from '../../shared/errors/app-error.js';
import { sendData } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { getCurrentUser, requireRole } from '../auth/authenticate.js';
import { describeOrder } from '../orders/order-query.service.js';
import type { PaymentGateway } from './payment-gateway.js';
import { refreshPayment, startPayment } from './payment-session.service.js';
import { PaymentModel } from './payment.model.js';
import { orderPaymentSchema } from './payment.schema.js';
import { settlePayment } from './settlement.service.js';

const unavailable = () =>
  new AppError(503, 'FEATURE_UNAVAILABLE', 'Online payment is not available.');

/**
 * Receives notifications of the payment provider. It needs the unchanged body to check the
 * signature, so it must be mounted before the JSON parser.
 */
export function createPaymentWebhook(
  gateway: PaymentGateway | null,
  logger: Logger,
): RequestHandler[] {
  const handler: RequestHandler = async (req, res) => {
    if (!gateway) throw unavailable();

    let sessionId: string | null;
    try {
      sessionId = gateway.readNotification(req.body as Buffer, req.get('stripe-signature') ?? '');
    } catch (error) {
      logger.warn({ err: error }, 'Payment notification refused');
      throw new AppError(400, 'BAD_REQUEST', 'The signature is not valid.');
    }

    // An error status here makes the provider send the notification again.
    const payment = sessionId && (await PaymentModel.findOne({ sessionId }));
    if (payment) await settlePayment(gateway, logger, payment);
    sendData(res, { received: true });
  };
  return [express.raw({ type: 'application/json', limit: '500kb' }), handler];
}

interface PaymentsRouterOptions {
  authenticate: RequestHandler;
  gateway: PaymentGateway | null;
  logger: Logger;
}

export function createPaymentsRouter({
  authenticate,
  gateway,
  logger,
}: PaymentsRouterOptions): Router {
  const router = Router();

  router.use(
    authenticate,
    requireRole('customer'),
    createRateLimiter({ windowMinutes: 15, limit: 30 }),
  );

  router.post('/start', async (req, res) => {
    if (!gateway) throw unavailable();
    const { orderId } = orderPaymentSchema.parse(req.body);
    const paymentUrl = await startPayment(gateway, logger, orderId, getCurrentUser(req)._id);
    sendData(res, { paymentUrl }, 201);
  });

  router.post('/refresh', async (req, res) => {
    if (!gateway) throw unavailable();
    const { orderId } = orderPaymentSchema.parse(req.body);
    const order = await refreshPayment(gateway, logger, orderId, getCurrentUser(req)._id);
    sendData(res, await describeOrder(order));
  });

  return router;
}
