import { Router, type RequestHandler } from 'express';
import { sendData } from '../../shared/http/responses.js';
import { getCurrentUser, requireRole } from '../auth/authenticate.js';
import { countOrders, findRecentOrders } from '../orders/order-statistics.service.js';
import { toOrderSummary } from '../orders/order.mapper.js';
import { updateProfileSchema } from './user.schema.js';
import { toProfile, updateProfile } from './user.service.js';

export function createProfileRouter(authenticate: RequestHandler): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/', (req, res) => {
    sendData(res, toProfile(getCurrentUser(req)));
  });

  router.patch('/', async (req, res) => {
    const input = updateProfileSchema.parse(req.body);
    const user = await updateProfile(getCurrentUser(req), input);
    sendData(res, toProfile(user));
  });

  router.get('/dashboard', requireRole('customer'), async (req, res) => {
    const { _id } = getCurrentUser(req);
    const [orders, recentOrders] = await Promise.all([countOrders(_id), findRecentOrders(_id)]);
    sendData(res, { orders, recentOrders: recentOrders.map(toOrderSummary) });
  });

  return router;
}
