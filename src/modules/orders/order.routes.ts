import { Router, type RequestHandler } from 'express';
import { sendData } from '../../shared/http/responses.js';
import { getCurrentUser, requireRole } from '../auth/authenticate.js';
import { getSettings } from '../settings/settings.service.js';
import { prepareCheckout, toQuote } from './checkout.service.js';

export function createOrdersRouter(authenticate: RequestHandler): Router {
  const router = Router();

  router.use(authenticate, requireRole('customer'));

  router.post('/quote', async (req, res) => {
    const checkout = await prepareCheckout(getCurrentUser(req)._id, await getSettings());
    sendData(res, toQuote(checkout));
  });

  return router;
}
