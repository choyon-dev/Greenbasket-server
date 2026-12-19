import { z } from 'zod';
import { amountSchema, paginationFields } from '../../shared/validation/common-schemas.js';
import { COUPON_TYPES } from './coupon.model.js';

const limitSchema = z.int().min(1).max(1_000_000).nullable().optional();
const optionalAmountSchema = amountSchema.min(1).nullable().optional();
const daySchema = z.iso.date().nullable().optional();

export const couponCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z\d][A-Z\d-]{2,29}$/, 'Use 3 to 30 letters, numbers or hyphens.');

export const createCouponSchema = z.strictObject({
  code: couponCodeSchema,
  type: z.enum(COUPON_TYPES),
  value: amountSchema.min(1),
  minSubtotal: optionalAmountSchema,
  maxDiscount: optionalAmountSchema,
  /** Days in Dhaka. Both are included. */
  startsOn: daySchema,
  endsOn: daySchema,
  usageLimit: limitSchema,
  limitPerCustomer: limitSchema,
  isActive: z.boolean().optional(),
});

export const updateCouponSchema = createCouponSchema
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Send at least one field to update.');

export const couponQuerySchema = z.object({
  ...paginationFields,
  search: z.string().trim().max(30).default(''),
});

export type CreateCouponInput = z.infer<typeof createCouponSchema>;
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
export type CouponQuery = z.infer<typeof couponQuerySchema>;
