import { z } from 'zod';
import { paginationFields } from '../../shared/validation/common-schemas.js';

export const adjustStockSchema = z.strictObject({
  change: z
    .int()
    .min(-100_000)
    .max(100_000)
    .refine((value) => value !== 0, 'Enter a number other than zero.'),
  note: z.string().trim().min(3).max(200),
});

export const stockMovementQuerySchema = z.object(paginationFields);
