import { z } from 'zod';
import { startOfDhakaDay } from '../../shared/time/dhaka-time.js';
import { endOfDhakaDay } from '../../shared/time/period.js';
import { objectIdSchema, paginationFields } from '../../shared/validation/common-schemas.js';

export const activityQuerySchema = z.object({
  ...paginationFields,
  actorId: objectIdSchema.optional(),
  /** Days in Dhaka, as YYYY-MM-DD. Both are included. */
  from: z.iso.date().transform(startOfDhakaDay).optional(),
  to: z.iso.date().transform(endOfDhakaDay).optional(),
});

export type ActivityQuery = z.infer<typeof activityQuerySchema>;
