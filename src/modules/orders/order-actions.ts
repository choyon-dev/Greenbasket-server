import { canChangeStatus, getNextStatus, type OrderStatus } from './order-status.js';
import type { Order } from './order.model.js';

type OrderState = Pick<Order, 'status' | 'paymentMethod' | 'paymentStatus'>;

const CUSTOMER_CAN_CANCEL: readonly OrderStatus[] = ['pending', 'confirmed'];

/** An online order must be paid before the store works on it. */
export function isWaitingForPayment({ paymentMethod, paymentStatus }: OrderState): boolean {
  return paymentMethod !== 'cod' && paymentStatus !== 'paid';
}

/** The customer can start or continue an online payment. */
export function canPayOnline(
  order: OrderState & Pick<Order, 'paymentExpiresAt'>,
  now = new Date(),
): boolean {
  return (
    order.status === 'pending' &&
    isWaitingForPayment(order) &&
    order.paymentExpiresAt !== null &&
    order.paymentExpiresAt > now
  );
}

export function canCustomerCancel({ status }: OrderState): boolean {
  return CUSTOMER_CAN_CANCEL.includes(status);
}

/** What the administrator can do now. The client shows exactly these actions. */
export function getAdminActions(order: OrderState) {
  return {
    nextStatus: isWaitingForPayment(order) ? null : getNextStatus(order.status),
    canCancel: canChangeStatus(order.status, 'cancelled'),
    canCollectCash:
      order.paymentMethod === 'cod' &&
      order.status === 'delivered' &&
      order.paymentStatus === 'unpaid',
  };
}
