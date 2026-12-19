import { z } from 'zod';
import { objectIdSchema, paginationFields } from '../../shared/validation/common-schemas.js';
import { couponCodeSchema } from '../coupons/coupon.schema.js';
import { PAYMENT_METHODS, PAYMENT_STATUSES } from '../payments/payment.model.js';
import { addressSchema, nameSchema, phoneSchema } from '../users/user.schema.js';
import { ORDER_STATUSES } from './order-status.js';

const optionalCouponSchema = couponCodeSchema.nullish().transform((code) => code ?? null);

export const quoteSchema = z.strictObject({ couponCode: optionalCouponSchema });

export const placeOrderSchema = z.strictObject({
  delivery: addressSchema.extend({
    name: nameSchema,
    phone: phoneSchema,
    note: z
      .string()
      .trim()
      .max(300)
      .nullish()
      .transform((note) => note || null),
  }),
  paymentMethod: z.enum(PAYMENT_METHODS),
  couponCode: optionalCouponSchema,
  /** The total that the customer saw. It is compared with the real total and never charged. */
  expectedTotal: z.int().min(0),
});

/** The client creates one key per checkout and repeats it when it repeats the request. */
export const placeOrderHeadersSchema = z
  .object({ 'idempotency-key': z.uuid('Send a UUID in the Idempotency-Key header.') })
  .transform((headers) => ({ idempotencyKey: headers['idempotency-key'] }));

export const customerOrderQuerySchema = z.object({
  ...paginationFields,
  status: z.enum(ORDER_STATUSES).optional(),
});

/** Cancelling is a separate request, because it needs a reason and returns stock. */
export const changeStatusSchema = z.strictObject({
  status: z.enum(ORDER_STATUSES).exclude(['cancelled']),
});

const reasonSchema = z.string().trim().min(3, 'Enter a short reason.').max(300);

export const adminCancelSchema = z.strictObject({ reason: reasonSchema });

export const orderNoteSchema = z.strictObject({ text: z.string().trim().min(1).max(500) });

export const customerCancelSchema = z.strictObject({ reason: reasonSchema.optional() });

export const adminOrderQuerySchema = z
  .object({
    ...paginationFields,
    /** Order number, or the customer's name, phone or email. */
    search: z.string().trim().max(100).default(''),
    customerId: objectIdSchema.optional(),
    status: z.enum(ORDER_STATUSES).optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
    /** Days in Dhaka, as YYYY-MM-DD. Both are included. */
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine(({ from, to }) => !from || !to || from <= to, {
    path: ['from'],
    message: 'The first day cannot be after the last day.',
  });

export type AdminOrderQuery = z.infer<typeof adminOrderQuerySchema>;
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
