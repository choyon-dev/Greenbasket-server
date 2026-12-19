import type { QueryFilter, Types } from 'mongoose';
import { OrderModel, type Order, type OrderDocument } from './order.model.js';
import { ORDER_STATUSES, type OrderStatus } from './order-status.js';

const RECENT_ORDERS = 5;

export interface OrderCounts {
  total: number;
  byStatus: Record<OrderStatus, number>;
}

/** Counts all orders, or the orders of one customer. Every status is present, also with zero. */
export async function countOrders(customerId?: Types.ObjectId): Promise<OrderCounts> {
  const groups = await OrderModel.aggregate<{ _id: OrderStatus; count: number }>([
    { $match: customerId ? { customerId } : {} },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const counts = new Map(groups.map(({ _id, count }) => [_id, count]));
  const byStatus = Object.fromEntries(
    ORDER_STATUSES.map((status) => [status, counts.get(status) ?? 0]),
  ) as Record<OrderStatus, number>;
  return { total: groups.reduce((total, { count }) => total + count, 0), byStatus };
}

export function findRecentOrders(customerId?: Types.ObjectId): Promise<OrderDocument[]> {
  return OrderModel.find(customerId ? { customerId } : {})
    .sort({ createdAt: -1, _id: -1 })
    .limit(RECENT_ORDERS);
}

/** Orders that wait for the store. An online order waits for the customer until it is paid. */
const WAITING_FOR_STORE: QueryFilter<Order> = {
  status: { $in: ['pending', 'confirmed', 'processing', 'ready_for_delivery'] },
  $or: [{ paymentMethod: 'cod' }, { paymentStatus: 'paid' }],
};

/** The order that has waited longest for the store, and how many wait in total. */
export async function getStoreQueue(): Promise<{ next: OrderDocument | null; count: number }> {
  const [next, count] = await Promise.all([
    OrderModel.findOne(WAITING_FOR_STORE).sort({ createdAt: 1, _id: 1 }),
    OrderModel.countDocuments(WAITING_FOR_STORE),
  ]);
  return { next, count };
}
