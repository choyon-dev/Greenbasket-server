import type { Types } from 'mongoose';
import { toOrderSummary } from './order.mapper.js';
import { OrderModel } from './order.model.js';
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

export async function listRecentOrders(customerId?: Types.ObjectId) {
  const orders = await OrderModel.find(customerId ? { customerId } : {})
    .sort({ createdAt: -1, _id: -1 })
    .limit(RECENT_ORDERS);
  return orders.map(toOrderSummary);
}
