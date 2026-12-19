import mongoose, { type ClientSession, type Types } from 'mongoose';
import { conflict, notFound } from '../../shared/errors/app-error.js';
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

function applyStatus(order: OrderDocument, { status, actorId, reason = null }: StatusUpdate): void {
  if (!canChangeStatus(order.status, status)) {
    throw conflict(
      `An order cannot change from ${order.status} to ${status}.`,
      'INVALID_STATUS_CHANGE',
    );
  }
  if (order.paymentMethod !== 'cod' && status !== 'cancelled' && order.paymentStatus !== 'paid') {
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
