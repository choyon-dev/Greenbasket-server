import { Router } from 'express';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { countOrders, findRecentOrders } from '../orders/order-statistics.service.js';
import { toOrderSummary } from '../orders/order.mapper.js';
import { customerQuerySchema, customerStatusSchema } from './customer.schema.js';
import { getCustomer, listCustomers, setCustomerStatus, toCustomer } from './customer.service.js';

export function createAdminCustomersRouter(): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = customerQuerySchema.parse(req.query);
    const { items, totalItems } = await listCustomers(query);
    sendPage(res, query, { items: items.map(toCustomer), totalItems });
  });

  router.get('/:id', async (req, res) => {
    const customer = await getCustomer(parseIdParam(req));
    const [orders, recentOrders] = await Promise.all([
      countOrders(customer._id),
      findRecentOrders(customer._id),
    ]);
    sendData(res, {
      ...toCustomer(customer),
      orders,
      recentOrders: recentOrders.map(toOrderSummary),
    });
  });

  router.patch('/:id/status', async (req, res) => {
    const id = parseIdParam(req);
    const { status } = customerStatusSchema.parse(req.body);
    sendData(res, toCustomer(await setCustomerStatus(id, status)));
  });

  return router;
}
