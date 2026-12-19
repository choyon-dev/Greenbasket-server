import type { QueryFilter, Types } from 'mongoose';
import { notFound } from '../../shared/errors/app-error.js';
import { getSkip, type Page, type PageRequest } from '../../shared/http/pagination.js';
import { PaymentModel } from '../payments/payment.model.js';
import { toOrderDetails } from './order.mapper.js';
import { OrderModel, type Order, type OrderDocument } from './order.model.js';

export async function findOrders(
  filter: QueryFilter<Order>,
  request: PageRequest,
): Promise<Page<OrderDocument>> {
  const [items, totalItems] = await Promise.all([
    OrderModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(getSkip(request))
      .limit(request.limit),
    OrderModel.countDocuments(filter),
  ]);
  return { items, totalItems };
}

/** Looks for the order among the customer's own, so another customer's order is "not found". */
export async function getCustomerOrder(
  orderId: string,
  customerId: Types.ObjectId,
): Promise<OrderDocument> {
  const order = await OrderModel.findOne({ _id: orderId, customerId });
  if (!order) throw notFound('This order does not exist.');
  return order;
}

/** The order together with its payments, as a customer may see it. */
export async function describeOrder(order: OrderDocument) {
  const payments = await PaymentModel.find({ orderId: order._id }).sort({ createdAt: 1 });
  return {
    ...toOrderDetails(order),
    payments: payments.map((payment) => ({
      id: payment.id,
      provider: payment.provider,
      amount: payment.amount,
      status: payment.status,
      refundStatus: payment.refundStatus,
      paidAt: payment.paidAt,
    })),
  };
}
