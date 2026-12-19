import { Router } from 'express';
import type { Logger } from '../../config/logger.js';
import { toDhakaDay } from '../../shared/time/dhaka-time.js';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { noteActivity } from '../activity/activity.service.js';
import { getCurrentUser } from '../auth/authenticate.js';
import type { Notifier } from '../notifications/notifier.js';
import {
  addOrderNote,
  collectCash,
  describeOrderForAdmin,
  getOrderForAdmin,
  searchOrders,
} from './order-admin.service.js';
import { exportOrders } from './order-export.service.js';
import { advanceOrder, cancelOrder } from './order-lifecycle.service.js';
import { countOrders } from './order-statistics.service.js';
import { toAdminOrderSummary } from './order.mapper.js';
import {
  adminCancelSchema,
  adminOrderQuerySchema,
  changeStatusSchema,
  orderNoteSchema,
} from './order.schema.js';

export function createAdminOrdersRouter(notifier: Notifier, logger: Logger): Router {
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

  router.get('/export', async (req, res) => {
    const { csv, orderCount } = await exportOrders(adminOrderQuerySchema.parse(req.query));
    // The file contains names and addresses, so it is recorded who took it.
    await noteActivity(
      {
        actorId: getCurrentUser(req)._id,
        action: 'orders.exported',
        target: `${orderCount} orders`,
      },
      logger,
    );
    res
      .attachment(`orders-${toDhakaDay(new Date())}.csv`)
      .type('text/csv')
      .send(csv);
  });

  router.get('/:id', async (req, res) => {
    sendData(res, await describeOrderForAdmin(await getOrderForAdmin(parseIdParam(req))));
  });

  router.post('/:id/notes', async (req, res) => {
    const id = parseIdParam(req);
    const { text } = orderNoteSchema.parse(req.body);
    const order = await addOrderNote(id, text, getCurrentUser(req)._id);
    sendData(res, await describeOrderForAdmin(order), 201);
  });

  router.patch('/:id/status', async (req, res) => {
    const id = parseIdParam(req);
    const { status } = changeStatusSchema.parse(req.body);
    const order = await advanceOrder(id, { status, actorId: getCurrentUser(req)._id });
    notifier.orderChanged(order._id);
    sendData(res, await describeOrderForAdmin(order));
  });

  router.post('/:id/cancel', async (req, res) => {
    const id = parseIdParam(req);
    const { reason } = adminCancelSchema.parse(req.body);
    const order = await cancelOrder(id, { reason, actorId: getCurrentUser(req)._id });
    notifier.orderChanged(order._id);
    sendData(res, await describeOrderForAdmin(order));
  });

  router.post('/:id/collect-cash', async (req, res) => {
    const order = await collectCash(parseIdParam(req), getCurrentUser(req)._id);
    sendData(res, await describeOrderForAdmin(order));
  });

  return router;
}
