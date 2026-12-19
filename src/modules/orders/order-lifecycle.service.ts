import mongoose, { type ClientSession, type Types } from 'mongoose';
import { conflict, notFound } from '../../shared/errors/app-error.js';
import { returnCouponUse } from '../coupons/coupon-use.service.js';
import { changeStock } from '../inventory/inventory.service.js';
import { PaymentModel } from '../payments/payment.model.js';
import { canCustomerCancel, isWaitingForPayment } from './order-actions.js';
import { canChangeStatus, type OrderStatus } from './order-status.js';
import { OrderModel, type OrderDocument } from './order.model.js';

interface StatusUpdate {
  status: OrderStatus;
  /** Null when the system makes the change. */
  actorId: Types.ObjectId | null;
  reason?: string | null;
}

/**
 * Changes an order inside a transaction. When two changes arrive together, the second one runs
 * again and sees the result of the first, so the checks always use the current order.
 */
async function changeOrder(
  orderId: Types.ObjectId | string,
  change: (order: OrderDocument, session: ClientSession) => Promise<void> | void,
): Promise<OrderDocument> {
  return mongoose.connection.transaction(async (session) => {
    const order = await OrderModel.findById(orderId, undefined, { session });
    if (!order) throw notFound('This order does not exist.');
    await change(order, session);
    return order.save({ session });
  });
}

/** Does not save. The caller must run it on an order that was read in the same transaction. */
export function applyStatus(
  order: OrderDocument,
  { status, actorId, reason = null }: StatusUpdate,
): void {
  if (!canChangeStatus(order.status, status)) {
    throw conflict(
      `An order cannot change from ${order.status} to ${status}.`,
      'INVALID_STATUS_CHANGE',
    );
  }
  if (status !== 'cancelled' && isWaitingForPayment(order)) {
    throw conflict('This order has not been paid yet.', 'PAYMENT_REQUIRED');
  }

  order.status = status;
  order.statusHistory.push({ status, changedBy: actorId, changedAt: new Date(), reason });
}

/** Moves an order to its next step. */
export function advanceOrder(
  orderId: string,
  update: StatusUpdate & { status: Exclude<OrderStatus, 'cancelled'> },
): Promise<OrderDocument> {
  return changeOrder(orderId, (order) => {
    applyStatus(order, update);
  });
}

interface Cancellation {
  actorId: Types.ObjectId | null;
  reason: string | null;
}

/**
 * The only way to cancel an order. Returns the items to stock and the use of a coupon exactly
 * once, and marks money that was already received for a refund.
 */
async function cancel(
  order: OrderDocument,
  { actorId, reason }: Cancellation,
  session: ClientSession,
): Promise<void> {
  applyStatus(order, { status: 'cancelled', actorId, reason });

  if (!order.stockRestoredAt) {
    order.stockRestoredAt = new Date();
    for (const { productId, quantity } of order.items) {
      await changeStock(
        { productId, change: quantity, reason: 'cancellation', orderId: order._id, actorId },
        session,
      );
    }
  }

  await returnCouponUse(order._id, session);

  await PaymentModel.updateMany(
    { orderId: order._id, status: 'paid', refundStatus: 'none' },
    { refundStatus: 'required' },
    { session },
  );
}

export function cancelOrder(orderId: string, details: Cancellation): Promise<OrderDocument> {
  return changeOrder(orderId, (order, session) => cancel(order, details, session));
}

/** Customers may cancel only their own orders, and only before the store prepares them. */
export function cancelOwnOrder(
  orderId: string,
  customerId: Types.ObjectId,
  reason: string | null,
): Promise<OrderDocument> {
  return changeOrder(orderId, async (order, session) => {
    if (!order.customerId.equals(customerId)) throw notFound('This order does not exist.');
    if (!canCustomerCancel(order)) {
      throw conflict(
        'This order can no longer be cancelled online. Please contact the store.',
        'INVALID_STATUS_CHANGE',
      );
    }
    await cancel(order, { actorId: customerId, reason }, session);
  });
}

/** Cancels an order whose time to pay is over, unless a payment arrived or is still open. */
export function expireUnpaidOrder(orderId: Types.ObjectId): Promise<OrderDocument> {
  return changeOrder(orderId, async (order, session) => {
    const hasOpenAttempt = await PaymentModel.exists({
      orderId: order._id,
      status: 'pending',
    }).session(session);
    if (order.status !== 'pending' || order.paymentStatus === 'paid' || hasOpenAttempt) return;

    await cancel(order, { actorId: null, reason: 'Payment was not completed in time.' }, session);
  });
}
