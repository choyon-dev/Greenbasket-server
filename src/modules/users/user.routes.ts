import { Router, type RequestHandler } from 'express';
import { AppError } from '../../shared/errors/app-error.js';
import { sendData } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { requireService, type Services } from '../integrations/services.js';
import { readImage } from '../uploads/read-image.js';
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

export function createProfileRouter(authenticate: RequestHandler, services: Services): Router {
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

  /** A picture for the profile, for customers and staff alike. The image is checked like any upload. */
  router.post('/photo', createRateLimiter({ windowMinutes: 60, limit: 10 }), async (req, res) => {
    const imageStorage = requireService(
      await services.getImageStorage(),
      'Picture uploads are off. Use the address of an image instead.',
    );
    const content = await readImage(req, res);
    let url: string;
    try {
      url = await imageStorage.upload(content);
    } catch (error) {
      req.log.error({ err: error }, 'Profile picture upload failed');
      throw new AppError(502, 'UPLOAD_FAILED', 'The picture could not be saved. Please try again.');
    }
    sendData(res, toProfile(await updateProfile(getCurrentUser(req), { photoUrl: url })));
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
