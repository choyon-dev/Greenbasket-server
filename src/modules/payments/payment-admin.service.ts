import mongoose, { type QueryFilter, type Types } from 'mongoose';
import { conflict, notFound } from '../../shared/errors/app-error.js';
import { getSkip, type Page } from '../../shared/http/pagination.js';
import { OrderModel } from '../orders/order.model.js';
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

/** Records a refund that the administrator completed at the provider. It moves no money. */
export function recordRefund(
  paymentId: string,
  adminId: Types.ObjectId,
  reference: string,
): Promise<PaymentDocument> {
  return mongoose.connection.transaction(async (session) => {
    const payment = await PaymentModel.findOneAndUpdate(
      { _id: paymentId, status: 'paid', refundStatus: 'required' },
      {
        status: 'refunded',
        refundStatus: 'completed',
        refundedAt: new Date(),
        refundReference: reference,
        recordedBy: adminId,
      },
      { returnDocument: 'after', session },
    );
    if (!payment) {
      const exists = await PaymentModel.exists({ _id: paymentId }).session(session);
      if (!exists) throw notFound('This payment does not exist.');
      throw conflict('No refund is due for this payment.', 'REFUND_NOT_DUE');
    }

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
