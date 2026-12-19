import { Router } from 'express';
import { sendPage } from '../../shared/http/responses.js';
import { activityQuerySchema } from './activity.schema.js';
import { listActivities } from './activity.service.js';

export function createAdminActivityRouter(): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = activityQuerySchema.parse(req.query);
    sendPage(res, query, await listActivities(query));
  });

  return router;
}
