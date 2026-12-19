import mongoose from 'mongoose';
import type { Logger } from '../../config/logger.js';
import { applyStatus } from '../orders/order-lifecycle.service.js';
import { OrderModel } from '../orders/order.model.js';
import type { PaymentGateway, VerifiedPayment } from './payment-gateway.js';
import { PaymentModel, type PaymentDocument } from './payment.model.js';
import type { Notification } from './payment.schema.js';

/**
 * Records money that the provider confirmed. Safe to run any number of times: a payment that is
 * already paid is left alone.
 */
function recordPaid(transactionId: string, verified: VerifiedPayment): Promise<void> {
  return mongoose.connection.transaction(async (session) => {
    const payment = await PaymentModel.findOne({ transactionId }, undefined, { session }).orFail();
    if (payment.status === 'paid' || payment.status === 'refunded') return;

    const order = await OrderModel.findById(payment.orderId, undefined, { session }).orFail();

    payment.status = 'paid';
    payment.paidAt = new Date();
    payment.providerReference = verified.providerReference;
    payment.isHighRisk = verified.isHighRisk;

    const isExpected = order.status === 'pending' && order.paymentStatus !== 'paid';
    if (!isExpected) {
      // The order was cancelled, or another attempt already paid for it.
      payment.refundStatus = 'required';
    }

    order.paymentStatus = 'paid';
    if (isExpected && !verified.isHighRisk) {
      applyStatus(order, { status: 'confirmed', actorId: null });
    }

    await payment.save({ session });
    await order.save({ session });
  });
}

/** Closes an attempt that nobody paid. The order stays open for another attempt. */
export function failPayment(transactionId: string): Promise<void> {
  return mongoose.connection.transaction(async (session) => {
    const payment = await PaymentModel.findOneAndUpdate(
      { transactionId, status: 'pending' },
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

function matches(payment: PaymentDocument, verified: VerifiedPayment): boolean {
  return (
    verified.transactionId === payment.transactionId &&
    verified.amount === payment.amount &&
    verified.currency === payment.currency
  );
}

/**
 * Asks the provider what happened to an attempt and records the answer. Every notification, every
 * browser return and the clean-up job come through here. The provider's answer is the only proof
 * of a payment. Throws when the provider cannot be reached, and then nothing changes.
 */
export async function settlePayment(
  gateway: PaymentGateway,
  logger: Logger,
  { tran_id: transactionId, val_id: validationId }: Notification,
): Promise<PaymentDocument | null> {
  const payment = await PaymentModel.findOne({ transactionId, provider: 'sslcommerz' });
  if (!payment) {
    logger.warn('Notification for an unknown payment');
    return null;
  }
  if (payment.status === 'paid' || payment.status === 'refunded') return payment;

  const verified = validationId
    ? await gateway.verify(validationId)
    : await gateway.findByTransactionId(transactionId);

  if (verified && matches(payment, verified)) {
    await recordPaid(transactionId, verified);
  } else if (verified) {
    logger.warn({ paymentId: payment.id }, 'Payment does not match the order and was not accepted');
  }
  return payment;
}

/**
 * Handles a report that the customer did not pay. Checks with the provider first, because the
 * report may be forged or late.
 */
export async function closeAttempt(
  gateway: PaymentGateway,
  logger: Logger,
  { tran_id }: Notification,
): Promise<PaymentDocument | null> {
  const payment = await settlePayment(gateway, logger, { tran_id });
  if (payment) await failPayment(tran_id);
  return payment;
}
