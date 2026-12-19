import { z } from 'zod';
import { objectIdSchema, paginationFields } from '../../shared/validation/common-schemas.js';
import { PAYMENT_METHODS, PAYMENT_STATUSES, REFUND_STATUSES } from './payment.model.js';

export const orderPaymentSchema = z.strictObject({ orderId: objectIdSchema });

export const paymentQuerySchema = z.object({
  ...paginationFields,
  provider: z.enum(PAYMENT_METHODS).optional(),
  status: z.enum(PAYMENT_STATUSES).optional(),
  refundStatus: z.enum(REFUND_STATUSES).optional(),
});

export type PaymentQuery = z.infer<typeof paymentQuerySchema>;
