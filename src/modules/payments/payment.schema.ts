import { z } from 'zod';
import { objectIdSchema, paginationFields } from '../../shared/validation/common-schemas.js';
import { PAYMENT_METHODS, PAYMENT_STATUSES, REFUND_STATUSES } from './payment.model.js';

export const startPaymentSchema = z.strictObject({ orderId: objectIdSchema });

/** Sent by anyone who knows the address, so nothing here is trusted. Other fields are ignored. */
export const notificationSchema = z.object({
  tran_id: z.string().min(1).max(60),
  val_id: z.string().min(1).max(100).optional(),
});

export const paymentQuerySchema = z.object({
  ...paginationFields,
  provider: z.enum(PAYMENT_METHODS).optional(),
  status: z.enum(PAYMENT_STATUSES).optional(),
  refundStatus: z.enum(REFUND_STATUSES).optional(),
});

export const refundSchema = z.strictObject({
  /** The provider's refund number, or another note that proves the refund. */
  reference: z.string().trim().min(3).max(100),
});

export type Notification = z.infer<typeof notificationSchema>;
export type PaymentQuery = z.infer<typeof paymentQuerySchema>;
