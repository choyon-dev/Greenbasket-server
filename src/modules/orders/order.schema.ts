import { z } from 'zod';
import { paginationFields } from '../../shared/validation/common-schemas.js';
import { addressSchema, nameSchema, phoneSchema } from '../users/user.schema.js';
import { ORDER_STATUSES } from './order-status.js';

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
  paymentMethod: z.literal('cod'),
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

export const customerCancelSchema = z.strictObject({ reason: reasonSchema.optional() });

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
