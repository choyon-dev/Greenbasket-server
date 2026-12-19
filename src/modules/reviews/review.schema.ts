import { z } from 'zod';
import { objectIdSchema, paginationFields } from '../../shared/validation/common-schemas.js';
import { REVIEW_STATUSES } from './review.model.js';

export const reviewParamsSchema = z.object({ productId: objectIdSchema });

export const writeReviewSchema = z.strictObject({
  rating: z.int().min(1).max(5),
  text: z.string().trim().max(1000).default(''),
});

export const decideReviewSchema = z.strictObject({
  status: z.enum(REVIEW_STATUSES).exclude(['waiting']),
  /** The revision that was read. */
  revision: z.int().min(1),
});

export const publicReviewQuerySchema = z.object(paginationFields);

export const adminReviewQuerySchema = z.object({
  ...paginationFields,
  status: z.enum(REVIEW_STATUSES).optional(),
});

export type WriteReviewInput = z.infer<typeof writeReviewSchema>;
export type DecideReviewInput = z.infer<typeof decideReviewSchema>;
export type AdminReviewQuery = z.infer<typeof adminReviewQuerySchema>;
