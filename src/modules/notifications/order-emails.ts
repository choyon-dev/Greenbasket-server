import { formatTaka } from '../../shared/text/money.js';
import type { Email } from '../email/email-sender.js';
import type { Order, OrderEmail } from '../orders/order.model.js';

type Content = Pick<Email, 'subject' | 'text'>;
type OrderState = Pick<Order, 'status' | 'paymentMethod' | 'paymentStatus'>;

/**
 * The email that belongs to the current state of an order, or null. An online order counts as
 * received only after its payment.
 */
export function getDueEmail({
  status,
  paymentMethod,
  paymentStatus,
}: OrderState): OrderEmail | null {
  switch (status) {
    case 'pending':
    case 'confirmed':
      return paymentMethod === 'cod' || paymentStatus === 'paid' ? 'received' : null;
    case 'out_for_delivery':
    case 'delivered':
    case 'cancelled':
      return status;
    default:
      return null;
  }
}

function describeItems({ items }: Order): string {
  return items
    .map(
      ({ name, unit, quantity, lineTotal }) =>
        `${quantity} x ${name} (${unit}): ${formatTaka(lineTotal)}`,
    )
    .join('\n');
}

function describePayment({ paymentMethod, paymentStatus, grandTotal }: Order): string {
  return paymentMethod === 'cod' && paymentStatus !== 'paid'
    ? `Please have ${formatTaka(grandTotal)} in cash ready.`
    : 'Your order is paid.';
}

function describeCancellation({ statusHistory, paymentStatus }: Order): string {
  const reason = statusHistory.findLast(({ status }) => status === 'cancelled')?.reason;
  return [reason && `Reason: ${reason}`, paymentStatus === 'paid' && 'We will return your payment.']
    .filter(Boolean)
    .join('\n');
}

const CONTENTS: Record<OrderEmail, (order: Order) => Content> = {
  received: (order) => ({
    subject: `We received your order ${order.orderNumber}`,
    text: [
      'Thank you for your order.',
      describeItems(order),
      [
        order.discount > 0 && `Discount: -${formatTaka(order.discount)}`,
        `Delivery: ${formatTaka(order.deliveryCharge)}`,
        `Total: ${formatTaka(order.grandTotal)}`,
      ]
        .filter(Boolean)
        .join('\n'),
      describePayment(order),
    ].join('\n\n'),
  }),
  out_for_delivery: (order) => ({
    subject: `Your order ${order.orderNumber} is on its way`,
    text: `Your groceries have left the store.\n\n${describePayment(order)}`,
  }),
  delivered: (order) => ({
    subject: `Your order ${order.orderNumber} was delivered`,
    text: 'Your order was delivered. Thank you for shopping with us.',
  }),
  cancelled: (order) => ({
    subject: `Your order ${order.orderNumber} was cancelled`,
    text: ['Your order was cancelled.', describeCancellation(order)].filter(Boolean).join('\n\n'),
  }),
};

export function createOrderEmail(kind: OrderEmail, order: Order, orderUrl: string): Content {
  const { subject, text } = CONTENTS[kind](order);
  return { subject, text: `Hello ${order.delivery.name},\n\n${text}\n\nYour order: ${orderUrl}` };
}
