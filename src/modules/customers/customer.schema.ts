import { z } from 'zod';
import { paginationFields } from '../../shared/validation/common-schemas.js';
import { USER_STATUSES } from '../users/user.model.js';

export const customerQuerySchema = z.object({
  ...paginationFields,
  /** Name, email or phone. */
  search: z.string().trim().max(100).default(''),
  status: z.enum(USER_STATUSES).optional(),
});

export const customerStatusSchema = z.strictObject({ status: z.enum(USER_STATUSES) });

export type CustomerQuery = z.infer<typeof customerQuerySchema>;
