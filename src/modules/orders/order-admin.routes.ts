import { Router } from 'express';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { getCurrentUser } from '../auth/authenticate.js';
import {
  collectCash,
  describeOrderForAdmin,
  getOrderForAdmin,
  searchOrders,
} from './order-admin.service.js';
import { advanceOrder, cancelOrder } from './order-lifecycle.service.js';
import { countOrders } from './order-statistics.service.js';
import { toAdminOrderSummary } from './order.mapper.js';
import { adminCancelSchema, adminOrderQuerySchema, changeStatusSchema } from './order.schema.js';

export function createAdminOrdersRouter(): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = adminOrderQuerySchema.parse(req.query);
    const { items, totalItems } = await searchOrders(query);
    sendPage(res, query, {
      items: items.map(toAdminOrderSummary),
      totalItems,
    });
  });

  router.get('/counts', async (_req, res) => {
    sendData(res, await countOrders());
  });

  router.get('/:id', async (req, res) => {
    sendData(res, await describeOrderForAdmin(await getOrderForAdmin(parseIdParam(req))));
  });

  router.patch('/:id/status', async (req, res) => {
    const id = parseIdParam(req);
    const { status } = changeStatusSchema.parse(req.body);
    const order = await advanceOrder(id, { status, actorId: getCurrentUser(req)._id });
    sendData(res, await describeOrderForAdmin(order));
  });

  router.post('/:id/cancel', async (req, res) => {
    const id = parseIdParam(req);
    const { reason } = adminCancelSchema.parse(req.body);
    const order = await cancelOrder(id, { reason, actorId: getCurrentUser(req)._id });
    sendData(res, await describeOrderForAdmin(order));
  });

  router.post('/:id/collect-cash', async (req, res) => {
    const order = await collectCash(parseIdParam(req), getCurrentUser(req)._id);
    sendData(res, await describeOrderForAdmin(order));
  });

  return router;
}
