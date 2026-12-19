import mongoose, { type Types } from 'mongoose';
import type { Logger } from '../../config/logger.js';
import { applyStatus } from '../orders/order-lifecycle.service.js';
import { OrderModel } from '../orders/order.model.js';
import type { PaymentGateway, SessionDetails } from './payment-gateway.js';
import { PaymentModel, type PaymentDocument } from './payment.model.js';

/**
 * Records money that the provider confirmed. Safe to run any number of times: a payment that is
 * already paid is left alone.
 */
function recordPaid(paymentId: Types.ObjectId, session: SessionDetails): Promise<void> {
  return mongoose.connection.transaction(async (dbSession) => {
    const options = { session: dbSession };
    const payment = await PaymentModel.findById(paymentId, undefined, options).orFail();
    if (payment.status === 'paid' || payment.status === 'refunded') return;

    const order = await OrderModel.findById(payment.orderId, undefined, options).orFail();

    payment.status = 'paid';
    payment.paidAt = new Date();
    payment.providerReference = session.paymentReference;
    payment.isHighRisk = session.isHighRisk;

    const isExpected = order.status === 'pending' && order.paymentStatus !== 'paid';
    if (!isExpected) {
      // The order was cancelled, or another attempt already paid for it.
      payment.refundStatus = 'required';
    }

    order.paymentStatus = 'paid';
    if (isExpected && !session.isHighRisk) {
      applyStatus(order, { status: 'confirmed', actorId: null });
    }

    await payment.save(options);
    await order.save(options);
  });
}

/** Closes an attempt that nobody paid. The order stays open for another attempt. */
export function failPayment(paymentId: Types.ObjectId): Promise<void> {
  return mongoose.connection.transaction(async (session) => {
    const payment = await PaymentModel.findOneAndUpdate(
      { _id: paymentId, status: 'pending' },
      { status: 'failed' },
      { session },
    );
    if (!payment) return;

    const hasOpenAttempt = await PaymentModel.exists({
      orderId: payment.orderId,
      status: 'pending',
    }).session(session);
    if (hasOpenAttempt) return;

    await OrderModel.updateOne(
      { _id: payment.orderId, paymentStatus: 'pending' },
      { paymentStatus: 'failed' },
      { session },
    );
  });
}

function matches(payment: PaymentDocument, session: SessionDetails): boolean {
  return (
    session.transactionId === payment.transactionId &&
    session.amount === payment.amount &&
    session.currency === payment.currency
  );
}

/**
 * Asks the provider what happened to an attempt and records the answer. Every notification, every
 * return of a customer and the clean-up job come through here. The provider's answer is the only
 * proof of a payment. Throws when the provider cannot be reached, and then nothing changes.
 *
 * Returns the address of the payment page when the customer can still pay there.
 */
export async function settlePayment(
  gateway: PaymentGateway,
  logger: Logger,
  payment: PaymentDocument,
): Promise<string | null> {
  if (payment.status === 'paid' || payment.status === 'refunded') return null;
  if (!payment.sessionId) return null;

  const session = await gateway.getSession(payment.sessionId);
  if (session.state === 'open') return session.url;

  if (session.state === 'closed') {
    await failPayment(payment._id);
  } else if (matches(payment, session)) {
    await recordPaid(payment._id, session);
  } else {
    logger.error({ paymentId: payment.id }, 'Payment does not match the order, check it by hand');
  }
  return null;
}

/** Ends an attempt: records a payment that arrived, or makes sure that none can arrive later. */
export async function closeAttempt(
  gateway: PaymentGateway,
  logger: Logger,
  payment: PaymentDocument,
): Promise<void> {
  const openUrl = await settlePayment(gateway, logger, payment);
  if (openUrl && payment.sessionId) await gateway.closeSession(payment.sessionId);
  await failPayment(payment._id);
}
