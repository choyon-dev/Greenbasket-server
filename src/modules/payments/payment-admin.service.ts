import mongoose, { type QueryFilter, type Types } from 'mongoose';
import type { Logger } from '../../config/logger.js';
import { AppError, conflict, notFound } from '../../shared/errors/app-error.js';
import { getSkip, type Page } from '../../shared/http/pagination.js';
import { OrderModel } from '../orders/order.model.js';
import type { PaymentGateway, RefundResult } from './payment-gateway.js';
import { PaymentModel, type Payment, type PaymentDocument } from './payment.model.js';
import type { PaymentQuery } from './payment.schema.js';

export async function listPayments({
  provider,
  status,
  refundStatus,
  ...request
}: PaymentQuery): Promise<Page<PaymentDocument>> {
  const filter: QueryFilter<Payment> = {
    ...(provider && { provider }),
    ...(status && { status }),
    ...(refundStatus && { refundStatus }),
  };
  const [items, totalItems] = await Promise.all([
    PaymentModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(getSkip(request))
      .limit(request.limit),
    PaymentModel.countDocuments(filter),
  ]);
  return { items, totalItems };
}

function completeRefund(
  paymentId: Types.ObjectId,
  adminId: Types.ObjectId,
  reference: string,
): Promise<PaymentDocument> {
  return mongoose.connection.transaction(async (session) => {
    const payment = await PaymentModel.findByIdAndUpdate(
      paymentId,
      {
        status: 'refunded',
        refundStatus: 'completed',
        refundedAt: new Date(),
        refundReference: reference,
        recordedBy: adminId,
      },
      { returnDocument: 'after', session },
    ).orFail();

    // A customer who paid twice gets one payment back. The order itself then stays paid.
    const isStillPaid = await PaymentModel.exists({
      orderId: payment.orderId,
      status: 'paid',
    }).session(session);
    if (!isStillPaid) {
      await OrderModel.updateOne(
        { _id: payment.orderId },
        { paymentStatus: 'refunded' },
        { session },
      );
    }
    return payment;
  });
}

/**
 * Sends the money back through the provider. Only a refund that the provider reports as completed
 * counts. Until then the payment stays marked, and the administrator can check it again.
 */
export async function refundPayment(
  gateway: PaymentGateway,
  logger: Logger,
  paymentId: string,
  adminId: Types.ObjectId,
): Promise<PaymentDocument> {
  const payment = await PaymentModel.findById(paymentId);
  if (!payment) throw notFound('This payment does not exist.');
  if (
    payment.status !== 'paid' ||
    payment.refundStatus !== 'required' ||
    !payment.providerReference
  ) {
    throw conflict('No refund is due for this payment.', 'REFUND_NOT_DUE');
  }

  let refund: RefundResult;
  try {
    refund = await gateway.refund(payment.providerReference, payment.amount);
  } catch (error) {
    logger.error({ err: error, paymentId }, 'Refund failed');
    throw new AppError(
      502,
      'REFUND_FAILED',
      'The refund did not work. Nothing was recorded. Please try again.',
    );
  }

  if (refund.isCompleted) return completeRefund(payment._id, adminId, refund.reference);
  payment.refundReference = refund.reference;
  return payment.save();
}
