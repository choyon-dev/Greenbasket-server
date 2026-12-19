import express, { Router, type RequestHandler } from 'express';
import type { Logger } from '../../config/logger.js';
import { AppError } from '../../shared/errors/app-error.js';
import { sendData } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { getCurrentUser, requireRole } from '../auth/authenticate.js';
import type { PaymentGateway } from './payment-gateway.js';
import { startPayment } from './payment-session.service.js';
import { notificationSchema, startPaymentSchema, type Notification } from './payment.schema.js';
import { closeAttempt, settlePayment } from './settlement.service.js';

interface SslcommerzRouterOptions {
  authenticate: RequestHandler;
  gateway: PaymentGateway | null;
  logger: Logger;
  clientUrl: string;
}

export function createSslcommerzRouter({
  authenticate,
  gateway,
  logger,
  clientUrl,
}: SslcommerzRouterOptions): Router {
  const router = Router();

  if (!gateway) {
    router.use(() => {
      throw new AppError(503, 'FEATURE_UNAVAILABLE', 'Online payment is not available.');
    });
    return router;
  }

  router.post(
    '/init',
    authenticate,
    requireRole('customer'),
    createRateLimiter({ windowMinutes: 15, limit: 10 }),
    async (req, res) => {
      const { orderId } = startPaymentSchema.parse(req.body);
      const url = await startPayment(gateway, logger, orderId, getCurrentUser(req)._id);
      sendData(res, { paymentUrl: url }, 201);
    },
  );

  // The provider sends HTML forms, without a user token. Their content is only a hint.
  router.use(express.urlencoded({ extended: false, limit: '20kb' }));

  /** The provider sends the customer's browser here. It must always end on a page of the shop. */
  const returnToShop = (settle: typeof settlePayment): RequestHandler => {
    return async (req, res) => {
      let path = '/account/orders';
      const notification = notificationSchema.safeParse(req.body);
      if (notification.success) {
        try {
          const payment = await settle(gateway, logger, notification.data);
          if (payment) path = `/payment/result/${payment.orderId.toString()}`;
        } catch (error) {
          // The notification or the clean-up job will settle this payment later.
          logger.error({ err: error }, 'Payment could not be settled after the return');
        }
      }
      res.redirect(303, `${clientUrl}${path}`);
    };
  };

  router.post('/success', returnToShop(settlePayment));
  router.post('/fail', returnToShop(closeAttempt));
  router.post('/cancel', returnToShop(closeAttempt));

  // An error status tells the provider that this notification was not processed.
  router.post('/ipn', async (req, res) => {
    const notification: Notification = notificationSchema.parse(req.body);
    const settle = notification.val_id ? settlePayment : closeAttempt;
    await settle(gateway, logger, notification);
    sendData(res, { received: true });
  });

  return router;
}
