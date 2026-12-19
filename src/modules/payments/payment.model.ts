import { model, Schema, type HydratedDocument, type Types } from 'mongoose';

export const PAYMENT_METHODS = ['cod', 'stripe'] as const;
export const PAYMENT_STATUSES = ['unpaid', 'pending', 'paid', 'failed', 'refunded'] as const;
export const REFUND_STATUSES = ['none', 'required', 'completed'] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type RefundStatus = (typeof REFUND_STATUSES)[number];

/** One attempt to pay one order. Card details are never stored. */
export interface Payment {
  orderId: Types.ObjectId;
  provider: PaymentMethod;
  /** Created by us, and sent to the provider for online payments. */
  transactionId: string;
  /** The payment page at the provider. */
  sessionId: string | null;
  /** The provider's own reference. */
  providerReference: string | null;
  amount: number;
  currency: 'BDT';
  status: PaymentStatus;
  refundStatus: RefundStatus;
  /** Money arrived, but the provider advises a check. Such an order is not confirmed by itself. */
  isHighRisk: boolean;
  paidAt: Date | null;
  refundedAt: Date | null;
  refundReference: string | null;
  /** The administrator who recorded the cash or made the refund, or null. */
  recordedBy: Types.ObjectId | null;
  createdAt: Date;
}

export type PaymentDocument = HydratedDocument<Payment>;

const paymentSchema = new Schema<Payment>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    provider: { type: String, enum: PAYMENT_METHODS, required: true },
    transactionId: { type: String, required: true, unique: true },
    sessionId: { type: String, default: null, index: true },
    providerReference: { type: String, default: null },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['BDT'], default: 'BDT' },
    status: { type: String, enum: PAYMENT_STATUSES, required: true },
    refundStatus: { type: String, enum: REFUND_STATUSES, default: 'none' },
    isHighRisk: { type: Boolean, default: false },
    paidAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null },
    refundReference: { type: String, default: null },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

paymentSchema.index({ status: 1, createdAt: -1 });
paymentSchema.index({ refundStatus: 1, createdAt: -1 });

export const PaymentModel = model<Payment>('Payment', paymentSchema);
