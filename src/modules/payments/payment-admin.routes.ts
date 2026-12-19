import { Router } from 'express';
import type { Logger } from '../../config/logger.js';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { noteActivity } from '../activity/activity.service.js';
import { asTaka } from '../activity/describe-changes.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { listPayments, refundPayment } from './payment-admin.service.js';
import { requireService, type Services } from '../integrations/services.js';
import { toAdminPayment } from './payment.mapper.js';
import { paymentQuerySchema } from './payment.schema.js';

export function createAdminPaymentsRouter(services: Services, logger: Logger): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = paymentQuerySchema.parse(req.query);
    const { items, totalItems } = await listPayments(query);
    sendPage(res, query, { items: items.map(toAdminPayment), totalItems });
  });

  router.post('/:id/refund', async (req, res) => {
    const id = parseIdParam(req);
    const gateway = requireService(
      await services.getPaymentGateway(),
      'Set up Stripe under Integrations first.',
    );
    const payment = await refundPayment(gateway, logger, id, getCurrentUser(req)._id);
    if (payment.refundStatus === 'completed') {
      await noteActivity(
        {
          actorId: getCurrentUser(req)._id,
          action: 'payment.refunded',
          target: payment.transactionId,
          changes: [{ label: 'Amount', from: null, to: asTaka(payment.amount) }],
        },
        logger,
      );
    }
    sendData(res, toAdminPayment(payment));
  });

  return router;
}
