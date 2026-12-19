import { z } from 'zod';
import { addressSchema, nameSchema, phoneSchema } from '../users/user.schema.js';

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

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
