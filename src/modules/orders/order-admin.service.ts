import mongoose, { type QueryFilter, type Types } from 'mongoose';
import { conflict, notFound } from '../../shared/errors/app-error.js';
import type { Page } from '../../shared/http/pagination.js';
import { createSearchFilter } from '../../shared/text/search.js';
import { startOfDhakaDay } from '../../shared/time/dhaka-time.js';
import { toAdminPayment } from '../payments/payment.mapper.js';
import { PaymentModel } from '../payments/payment.model.js';
import { UserModel } from '../users/user.model.js';
import { getAdminActions } from './order-actions.js';
import { findOrders, getOrderPayments } from './order-query.service.js';
import { toOrderDetails } from './order.mapper.js';
import { OrderModel, type Order, type OrderDocument } from './order.model.js';
import type { AdminOrderQuery } from './order.schema.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function getDateFilter({ from, to }: AdminOrderQuery): QueryFilter<Order> {
  if (!from && !to) return {};
  return {
    createdAt: {
      ...(from && { $gte: startOfDhakaDay(from) }),
      // The last day is included.
      ...(to && { $lt: new Date(startOfDhakaDay(to).getTime() + DAY_MS) }),
    },
  };
}

export function searchOrders(query: AdminOrderQuery): Promise<Page<OrderDocument>> {
  const { search, customerId, status, paymentMethod, paymentStatus } = query;
  const filter: QueryFilter<Order> = {
    ...createSearchFilter<Order>(search, [
      'orderNumber',
      'customerEmail',
      'delivery.name',
      'delivery.phone',
    ]),
    ...getDateFilter(query),
    ...(customerId && { customerId }),
    ...(status && { status }),
    ...(paymentMethod && { paymentMethod }),
    ...(paymentStatus && { paymentStatus }),
  };
  return findOrders(filter, query);
}

export async function getOrderForAdmin(orderId: string): Promise<OrderDocument> {
  const order = await OrderModel.findById(orderId);
  if (!order) throw notFound('This order does not exist.');
  return order;
}

/** Records cash that was received. Delivery never does this by itself. */
export function collectCash(orderId: string, adminId: Types.ObjectId): Promise<OrderDocument> {
  return mongoose.connection.transaction(async (session) => {
    const order = await OrderModel.findOneAndUpdate(
      { _id: orderId, paymentMethod: 'cod', status: 'delivered', paymentStatus: 'unpaid' },
      { paymentStatus: 'paid' },
      { returnDocument: 'after', session },
    );
    if (!order) {
      await getOrderForAdmin(orderId);
      throw conflict(
        'Cash can be recorded once, for a delivered Cash on Delivery order.',
        'CASH_NOT_COLLECTABLE',
      );
    }

    await PaymentModel.updateOne(
      { orderId: order._id, provider: 'cod' },
      { status: 'paid', paidAt: new Date(), recordedBy: adminId },
      { session },
    ).orFail();
    return order;
  });
}

/** Names of the people in the history. A change without a person was made by the system. */
async function describeHistory({ statusHistory }: OrderDocument) {
  const people = await UserModel.find({
    _id: { $in: statusHistory.flatMap(({ changedBy }) => changedBy ?? []) },
  });
  const peopleById = new Map(people.map((person) => [person.id, person]));

  return statusHistory.map(({ status, changedAt, changedBy, reason }) => {
    const person = changedBy && peopleById.get(changedBy.toString());
    return {
      status,
      changedAt,
      changedBy: person ? { id: person.id, name: person.name, role: person.role } : null,
      reason,
    };
  });
}

/** Adds what only the administrator may see. */
export async function describeOrderForAdmin(order: OrderDocument) {
  const payments = await getOrderPayments(order);
  return {
    ...toOrderDetails(order),
    payments: payments.map(toAdminPayment),
    actions: getAdminActions(order),
    customerId: order.customerId.toString(),
    customerEmail: order.customerEmail,
    statusHistory: await describeHistory(order),
  };
}
