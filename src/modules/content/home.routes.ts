import { Router } from 'express';
import type { Logger } from '../../config/logger.js';
import { sendData } from '../../shared/http/responses.js';
import { noteActivity } from '../activity/activity.service.js';
import { describeChanges } from '../activity/describe-changes.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { updateHomeContentSchema } from './home-content.schema.js';
import { getAdminHomeContent, getHomePage, updateHomeContent } from './home-content.service.js';

const LOGGED_FIELDS = {
  heroSlides: { label: 'Top of the page' },
  bagProducts: { label: 'Groceries around the bag' },
  sections: { label: 'Sections' },
  featuredProducts: { label: 'Featured products' },
  benefits: { label: 'Reasons to shop' },
  orderSteps: { label: 'How ordering works' },
  assistantQuestions: { label: 'Questions for the assistant' },
};

export function createHomeRouter(): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    sendData(res, await getHomePage());
  });

  return router;
}

export function createAdminHomeContentRouter(logger: Logger): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    sendData(res, await getAdminHomeContent());
  });

  router.patch('/', async (req, res) => {
    const input = updateHomeContentSchema.parse(req.body);
    const before = await getAdminHomeContent();
    const after = await updateHomeContent(input);
    await noteActivity(
      {
        actorId: getCurrentUser(req)._id,
        action: 'home.updated',
        target: 'Home page',
        changes: describeChanges(before, after, LOGGED_FIELDS),
      },
      logger,
    );
    sendData(res, after);
  });

  return router;
}
