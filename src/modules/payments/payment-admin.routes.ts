import { Router } from 'express';
import type { Logger } from '../../config/logger.js';
import { AppError } from '../../shared/errors/app-error.js';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { listPayments, refundPayment } from './payment-admin.service.js';
import type { PaymentGateway } from './payment-gateway.js';
import { toAdminPayment } from './payment.mapper.js';
import { paymentQuerySchema } from './payment.schema.js';

export function createAdminPaymentsRouter(gateway: PaymentGateway | null, logger: Logger): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = paymentQuerySchema.parse(req.query);
    const { items, totalItems } = await listPayments(query);
    sendPage(res, query, { items: items.map(toAdminPayment), totalItems });
  });

  router.post('/:id/refund', async (req, res) => {
    const id = parseIdParam(req);
    if (!gateway) {
      throw new AppError(503, 'FEATURE_UNAVAILABLE', 'Online payment is not available.');
    }
    const payment = await refundPayment(gateway, logger, id, getCurrentUser(req)._id);
    sendData(res, toAdminPayment(payment));
  });

  return router;
}
