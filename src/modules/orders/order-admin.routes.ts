import { Router } from 'express';
import { sendData } from '../../shared/http/responses.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { advanceOrder } from './order-lifecycle.service.js';
import { describeOrder } from './order-query.service.js';
import { changeStatusSchema } from './order.schema.js';

export function createAdminOrdersRouter(): Router {
  const router = Router();

  router.patch('/:id/status', async (req, res) => {
    const id = parseIdParam(req);
    const { status } = changeStatusSchema.parse(req.body);
    const order = await advanceOrder(id, { status, actorId: getCurrentUser(req)._id });
    sendData(res, await describeOrder(order));
  });

  return router;
}
