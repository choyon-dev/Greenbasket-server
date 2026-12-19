import { Router, type RequestHandler } from 'express';
import type { Logger } from '../../config/logger.js';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { noteActivity } from '../activity/activity.service.js';
import { getCurrentUser, requireRole } from '../auth/authenticate.js';
import {
  adminReviewQuerySchema,
  decideReviewSchema,
  reviewParamsSchema,
  writeReviewSchema,
} from './review.schema.js';
import {
  decideReview,
  getOwnReview,
  listReviewsForAdmin,
  toOwnReview,
  writeReview,
} from './review.service.js';

/** The own review of a customer. Everybody reads reviews below /api/products. */
export function createReviewsRouter(authenticate: RequestHandler): Router {
  const router = Router();

  router.use(authenticate, requireRole('customer'));

  router.get('/:productId', async (req, res) => {
    const { productId } = reviewParamsSchema.parse(req.params);
    sendData(res, await getOwnReview(getCurrentUser(req)._id, productId));
  });

  router.put(
    '/:productId',
    createRateLimiter({ windowMinutes: 15, limit: 20 }),
    async (req, res) => {
      const { productId } = reviewParamsSchema.parse(req.params);
      const input = writeReviewSchema.parse(req.body);
      const review = await writeReview(getCurrentUser(req)._id, productId, input);
      sendData(res, { canReview: true, review: toOwnReview(review) });
    },
  );

  return router;
}

export function createAdminReviewsRouter(logger: Logger): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = adminReviewQuerySchema.parse(req.query);
    sendPage(res, query, await listReviewsForAdmin(query));
  });

  router.patch('/:id', async (req, res) => {
    const id = parseIdParam(req);
    const input = decideReviewSchema.parse(req.body);
    const review = await decideReview(id, input);
    await noteActivity(
      {
        actorId: getCurrentUser(req)._id,
        action: `review.${input.status}`,
        target: `${review.productName ?? 'Product'}, ${review.customerName ?? 'customer'}`,
      },
      logger,
    );
    sendData(res, review);
  });

  return router;
}
