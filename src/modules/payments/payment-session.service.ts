import { randomBytes } from 'node:crypto';
import mongoose, { type Types } from 'mongoose';
import type { Logger } from '../../config/logger.js';
import { AppError, conflict, notFound } from '../../shared/errors/app-error.js';
import { OrderModel, type OrderDocument } from '../orders/order.model.js';
import type { PaymentGateway } from './payment-gateway.js';
import { PaymentModel, type PaymentDocument } from './payment.model.js';
import { failPayment } from './settlement.service.js';

function assertPayable(order: OrderDocument): void {
  if (order.paymentMethod !== 'sslcommerz') {
    throw conflict('This order is paid in cash on delivery.', 'PAYMENT_NOT_POSSIBLE');
  }
  if (order.paymentStatus === 'paid') {
    throw conflict('This order is already paid.', 'PAYMENT_NOT_POSSIBLE');
  }
  const isExpired = !order.paymentExpiresAt || order.paymentExpiresAt <= new Date();
  if (order.status !== 'pending' || isExpired) {
    throw conflict('The time to pay for this order is over.', 'PAYMENT_EXPIRED');
  }
}

/** Saves the attempt before the customer leaves, so that no payment can arrive unknown. */
function createAttempt(
  orderId: string,
  customerId: Types.ObjectId,
): Promise<{ order: OrderDocument; payment: PaymentDocument }> {
  return mongoose.connection.transaction(async (session) => {
    const order = await OrderModel.findOne({ _id: orderId, customerId }, undefined, { session });
    if (!order) throw notFound('This order does not exist.');
    assertPayable(order);

    const payment = await new PaymentModel({
      orderId: order._id,
      provider: 'sslcommerz',
      // The provider allows 30 characters. The random part cannot be guessed.
      transactionId: `${order.orderNumber}-${randomBytes(6).toString('hex')}`,
      amount: order.grandTotal,
      status: 'pending',
    }).save({ session });

    order.paymentStatus = 'pending';
    await order.save({ session });
    return { order, payment };
  });
}

/** Returns the address of the hosted payment page. */
export async function startPayment(
  gateway: PaymentGateway,
  logger: Logger,
  orderId: string,
  customerId: Types.ObjectId,
): Promise<string> {
  const { order, payment } = await createAttempt(orderId, customerId);
  const { delivery } = order;

  try {
    return await gateway.createSession({
      transactionId: payment.transactionId,
      amount: payment.amount,
      orderNumber: order.orderNumber,
      itemCount: order.items.length,
      customer: {
        name: delivery.name,
        email: order.customerEmail,
        phone: delivery.phone,
        address: `${delivery.addressLine}, ${delivery.area}`,
        city: delivery.city,
      },
    });
  } catch (error) {
    logger.error({ err: error, paymentId: payment.id }, 'Payment session failed');
    await failPayment(payment.transactionId);
    throw new AppError(
      502,
      'PAYMENT_UNAVAILABLE',
      'Online payment is not available right now. Please try again.',
    );
  }
}
