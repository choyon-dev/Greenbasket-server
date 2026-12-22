import { Router, type RequestHandler } from 'express';
import { sendData } from '../../shared/http/responses.js';
import { getCurrentUser, requireRole } from '../auth/authenticate.js';
import { countOrders, findRecentOrders } from '../orders/order-statistics.service.js';
import { toOrderSummary } from '../orders/order.mapper.js';
import { updateProfileSchema } from './user.schema.js';
import { z } from 'zod';
import { objectIdSchema } from '../../shared/validation/common-schemas.js';
import { savedAddressSchema } from './saved-address.schema.js';
import {
  addAddress,
  changeAddress,
  makeDefault,
  removeAddress,
  toSavedAddress,
} from './saved-address.service.js';
import { toProfile, updateProfile } from './user.service.js';

const addressParamsSchema = z.object({ id: objectIdSchema });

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

  router.get('/addresses', requireRole('customer'), (req, res) => {
    sendData(res, getCurrentUser(req).savedAddresses.map(toSavedAddress));
  });

  router.post('/addresses', requireRole('customer'), async (req, res) => {
    const input = savedAddressSchema.parse(req.body);
    sendData(res, await addAddress(getCurrentUser(req), input), 201);
  });

  router.put('/addresses/:id', requireRole('customer'), async (req, res) => {
    const { id } = addressParamsSchema.parse(req.params);
    const input = savedAddressSchema.parse(req.body);
    sendData(res, await changeAddress(getCurrentUser(req), id, input));
  });

  router.delete('/addresses/:id', requireRole('customer'), async (req, res) => {
    const { id } = addressParamsSchema.parse(req.params);
    sendData(res, await removeAddress(getCurrentUser(req), id));
  });

  /** Makes the address the one that checkout starts with. */
  router.post('/addresses/:id/default', requireRole('customer'), async (req, res) => {
    const { id } = addressParamsSchema.parse(req.params);
    sendData(res, toProfile(await makeDefault(getCurrentUser(req), id)));
  });

  router.get('/dashboard', requireRole('customer'), async (req, res) => {
    const { _id } = getCurrentUser(req);
    const [orders, recentOrders] = await Promise.all([countOrders(_id), findRecentOrders(_id)]);
    sendData(res, { orders, recentOrders: recentOrders.map(toOrderSummary) });
  });

  return router;
}
