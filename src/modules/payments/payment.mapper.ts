import type { PaymentDocument } from './payment.model.js';

export function toPayment(payment: PaymentDocument) {
  return {
    id: payment.id,
    provider: payment.provider,
    amount: payment.amount,
    currency: payment.currency,
    status: payment.status,
    refundStatus: payment.refundStatus,
    paidAt: payment.paidAt,
    refundedAt: payment.refundedAt,
  };
}

export function toAdminPayment(payment: PaymentDocument) {
  return {
    ...toPayment(payment),
    orderId: payment.orderId.toString(),
    transactionId: payment.transactionId,
    providerReference: payment.providerReference,
    isHighRisk: payment.isHighRisk,
    refundReference: payment.refundReference,
    recordedBy: payment.recordedBy?.toString() ?? null,
    createdAt: payment.createdAt,
  };
}
