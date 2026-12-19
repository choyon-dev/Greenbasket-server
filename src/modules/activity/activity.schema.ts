import { z } from 'zod';
import { startOfDhakaDay } from '../../shared/time/dhaka-time.js';
import { objectIdSchema, paginationFields } from '../../shared/validation/common-schemas.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const activityQuerySchema = z.object({
  ...paginationFields,
  actorId: objectIdSchema.optional(),
  /** Days in Dhaka, as YYYY-MM-DD. Both are included. */
  from: z.iso.date().transform(startOfDhakaDay).optional(),
  to: z.iso
    .date()
    .transform((day) => new Date(startOfDhakaDay(day).getTime() + DAY_MS))
    .optional(),
});

export type ActivityQuery = z.infer<typeof activityQuerySchema>;
