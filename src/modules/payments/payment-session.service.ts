import { randomBytes } from 'node:crypto';
import mongoose, { type Types } from 'mongoose';
import type { Logger } from '../../config/logger.js';
import { AppError, conflict } from '../../shared/errors/app-error.js';
import { canPayOnline } from '../orders/order-actions.js';
import { getCustomerOrder } from '../orders/order-query.service.js';
import { OrderModel, type OrderDocument } from '../orders/order.model.js';
import type { PaymentGateway } from './payment-gateway.js';
import { PaymentModel, type PaymentDocument } from './payment.model.js';
import { failPayment, settlePayment } from './settlement.service.js';

function assertPayable(order: OrderDocument): void {
  if (canPayOnline(order)) return;
  if (order.paymentMethod === 'cod') {
    throw conflict('This order is paid in cash on delivery.', 'PAYMENT_NOT_POSSIBLE');
  }
  if (order.paymentStatus === 'paid') {
    throw conflict('This order is already paid.', 'PAYMENT_NOT_POSSIBLE');
  }
  throw conflict('The time to pay for this order is over.', 'PAYMENT_EXPIRED');
}

function findOpenAttempt(orderId: Types.ObjectId): Promise<PaymentDocument | null> {
  return PaymentModel.findOne({ orderId, provider: 'stripe', status: 'pending' });
}

/** Saves the attempt before the customer leaves, so that no payment can arrive unknown. */
function createAttempt(
  orderId: Types.ObjectId,
): Promise<{ order: OrderDocument; payment: PaymentDocument }> {
  return mongoose.connection.transaction(async (session) => {
    const order = await OrderModel.findById(orderId, undefined, { session }).orFail();
    assertPayable(order);

    // Two clicks at once must not give two payment pages.
    const isStarting = await PaymentModel.exists({ orderId, status: 'pending' }).session(session);
    if (isStarting) {
      throw conflict('The payment is just starting. Please try again.', 'PAYMENT_STARTING');
    }

    const payment = await new PaymentModel({
      orderId: order._id,
      provider: 'stripe',
      transactionId: `${order.orderNumber}-${randomBytes(6).toString('hex')}`,
      amount: order.grandTotal,
      status: 'pending',
    }).save({ session });

    order.paymentStatus = 'pending';
    await order.save({ session });
    return { order, payment };
  });
}

/**
 * Returns the address of the payment page. A customer who comes back gets the page that is still
 * open, so that one order is not paid twice.
 */
export async function startPayment(
  gateway: PaymentGateway,
  logger: Logger,
  orderId: string,
  customerId: Types.ObjectId,
): Promise<string> {
  const ownOrder = await getCustomerOrder(orderId, customerId);
  assertPayable(ownOrder);

  const openAttempt = await findOpenAttempt(ownOrder._id);
  if (openAttempt) {
    const url = await settlePayment(gateway, logger, openAttempt);
    if (url) return url;
  }

  const { order, payment } = await createAttempt(ownOrder._id);
  try {
    const { sessionId, url } = await gateway.createSession({
      transactionId: payment.transactionId,
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerEmail: order.customerEmail,
      amount: payment.amount,
    });
    payment.sessionId = sessionId;
    await payment.save();
    return url;
  } catch (error) {
    logger.error({ err: error, paymentId: payment.id }, 'Payment session failed');
    await failPayment(payment._id);
    throw new AppError(
      502,
      'PAYMENT_UNAVAILABLE',
      'Online payment is not available right now. Please try again.',
    );
  }
}

/**
 * Brings the order up to date when the customer returns from the payment page. The notification
 * of the provider may arrive later, or not at all on a developer's computer.
 */
export async function refreshPayment(
  gateway: PaymentGateway,
  logger: Logger,
  orderId: string,
  customerId: Types.ObjectId,
): Promise<OrderDocument> {
  const order = await getCustomerOrder(orderId, customerId);
  const openAttempt = await findOpenAttempt(order._id);
  if (!openAttempt) return order;

  await settlePayment(gateway, logger, openAttempt);
  return getCustomerOrder(orderId, customerId);
}
