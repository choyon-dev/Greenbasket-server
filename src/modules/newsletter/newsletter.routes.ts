import { Router } from 'express';
import { z } from 'zod';
import type { Logger } from '../../config/logger.js';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { paginationFields, parseIdParam } from '../../shared/validation/common-schemas.js';
import { toDhakaDay } from '../../shared/time/dhaka-time.js';
import { noteActivity } from '../activity/activity.service.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { requireService, type Services } from '../integrations/services.js';
import {
  confirmSubscription,
  exportSubscribers,
  listSubscribers,
  removeSubscriber,
  subscribe,
  unsubscribe,
} from './newsletter.service.js';
import { SUBSCRIBER_STATUSES } from './subscriber.model.js';

const subscribeSchema = z.strictObject({ email: z.email('Enter a valid email address.').max(254) });
const tokenSchema = z.strictObject({ token: z.string().min(20).max(100) });
const adminQuerySchema = z.object({
  ...paginationFields,
  search: z.string().trim().max(100).optional(),
  status: z.enum(SUBSCRIBER_STATUSES).optional(),
});

export function createNewsletterRouter(services: Services, clientUrl: string): Router {
  const router = Router();

  // Every sign-up sends an email, so a script must not use the form to flood inboxes.
  router.post('/', createRateLimiter({ windowMinutes: 15, limit: 5 }), async (req, res) => {
    const { email } = subscribeSchema.parse(req.body);
    const sender = requireService(
      await services.getEmailSender(),
      'The newsletter is not available right now.',
    );
    await subscribe(email.toLowerCase(), sender, clientUrl);
    res.status(202).end();
  });

  router.post('/confirm', createRateLimiter({ windowMinutes: 15, limit: 20 }), async (req, res) => {
    await confirmSubscription(tokenSchema.parse(req.body).token);
    res.status(204).end();
  });

  router.post(
    '/unsubscribe',
    createRateLimiter({ windowMinutes: 15, limit: 20 }),
    async (req, res) => {
      await unsubscribe(tokenSchema.parse(req.body).token);
      res.status(204).end();
    },
  );

  return router;
}

export function createAdminNewsletterRouter(logger: Logger): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = adminQuerySchema.parse(req.query);
    sendPage(res, query, await listSubscribers(query));
  });

  router.get('/export', async (req, res) => {
    const { csv, count } = await exportSubscribers();
    // The file contains email addresses, so it is recorded who took it.
    await noteActivity(
      {
        actorId: getCurrentUser(req)._id,
        action: 'newsletter.exported',
        target: `${count} addresses`,
      },
      logger,
    );
    res
      .attachment(`newsletter-${toDhakaDay(new Date())}.csv`)
      .type('text/csv')
      .send(csv);
  });

  router.delete('/:id', async (req, res) => {
    const subscriber = await removeSubscriber(parseIdParam(req));
    await noteActivity(
      { actorId: getCurrentUser(req)._id, action: 'subscriber.removed', target: subscriber.email },
      logger,
    );
    sendData(res, { id: subscriber.id });
  });

  return router;
}
