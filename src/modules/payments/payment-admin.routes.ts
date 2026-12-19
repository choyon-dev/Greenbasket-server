import { Router } from 'express';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { listPayments, recordRefund } from './payment-admin.service.js';
import { toAdminPayment } from './payment.mapper.js';
import { paymentQuerySchema, refundSchema } from './payment.schema.js';

export function createAdminPaymentsRouter(): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = paymentQuerySchema.parse(req.query);
    const { items, totalItems } = await listPayments(query);
    sendPage(res, query, { items: items.map(toAdminPayment), totalItems });
  });

  router.post('/:id/refund', async (req, res) => {
    const id = parseIdParam(req);
    const { reference } = refundSchema.parse(req.body);
    const payment = await recordRefund(id, getCurrentUser(req)._id, reference);
    sendData(res, toAdminPayment(payment));
  });

  return router;
}
