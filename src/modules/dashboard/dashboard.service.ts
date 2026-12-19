import type { QueryFilter } from 'mongoose';
import { DHAKA_TIME_ZONE } from '../../shared/time/dhaka-time.js';
import { CategoryModel } from '../categories/category.model.js';
import { OrderModel, type Order } from '../orders/order.model.js';
import {
  countOrders,
  findRecentOrders,
  getStoreQueue,
} from '../orders/order-statistics.service.js';
import { toAdminOrderSummary } from '../orders/order.mapper.js';
import { PaymentModel, type PaymentMethod } from '../payments/payment.model.js';
import { ProductModel } from '../products/product.model.js';
import { UserModel } from '../users/user.model.js';
import type { SalesQuery } from './dashboard.schema.js';
import { addDays, countDays, listPeriods, PERIOD_FORMATS, toDateRange } from './sales-periods.js';

const TOP_PRODUCTS = 5;

interface SalesTotals {
  orderCount: number;
  grossOrderValue: number;
  collected: number;
}

interface SalesPeriod extends SalesTotals {
  /** A day (2026-12-19) or a month (2026-12). */
  period: string;
}

/** Orders that count as sales: not cancelled, and online orders only when they are paid. */
const SALES_FILTER: QueryFilter<Order> = {
  status: { $ne: 'cancelled' },
  $or: [{ paymentMethod: 'cod' }, { paymentStatus: 'paid' }],
};

async function sumGrossOrderValue(): Promise<number> {
  const [result] = await OrderModel.aggregate<{ total: number }>([
    { $match: SALES_FILTER },
    { $group: { _id: null, total: { $sum: '$grandTotal' } } },
  ]);
  return result?.total ?? 0;
}

/** Money that was received and not given back. */
async function sumCollectedMoney() {
  const groups = await PaymentModel.aggregate<{
    _id: PaymentMethod;
    total: number;
    refundsDue: number;
  }>([
    { $match: { status: 'paid' } },
    {
      $group: {
        _id: '$provider',
        total: { $sum: '$amount' },
        refundsDue: { $sum: { $cond: [{ $eq: ['$refundStatus', 'required'] }, '$amount', 0] } },
      },
    },
  ]);

  const getTotal = (method: PaymentMethod) => groups.find(({ _id }) => _id === method)?.total ?? 0;
  return {
    collectedCod: getTotal('cod'),
    onlineRevenue: getTotal('sslcommerz'),
    refundsDue: groups.reduce((sum, { refundsDue }) => sum + refundsDue, 0),
  };
}

/** Counts delivered orders only. Name and picture come from the newest order of the product. */
function listTopProducts() {
  return OrderModel.aggregate<{
    productId: string;
    name: string;
    imageUrl: string | null;
    quantity: number;
  }>([
    { $match: { status: 'delivered' } },
    { $sort: { createdAt: 1 } },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.productId',
        name: { $last: '$items.name' },
        imageUrl: { $last: '$items.imageUrl' },
        quantity: { $sum: '$items.quantity' },
      },
    },
    { $sort: { quantity: -1, _id: 1 } },
    { $limit: TOP_PRODUCTS },
    { $project: { _id: 0, productId: { $toString: '$_id' }, name: 1, imageUrl: 1, quantity: 1 } },
  ]);
}

export async function getAdminSummary() {
  const [
    customers,
    activeProducts,
    lowStockProducts,
    categories,
    orders,
    grossOrderValue,
    money,
    topProducts,
    recentOrders,
    queue,
  ] = await Promise.all([
    UserModel.countDocuments({ role: 'customer' }),
    ProductModel.countDocuments({ isActive: true, isPublished: true, archivedAt: null }),
    ProductModel.countDocuments({
      archivedAt: null,
      $expr: { $lte: ['$stock', '$lowStockThreshold'] },
    }),
    CategoryModel.countDocuments(),
    countOrders(),
    sumGrossOrderValue(),
    sumCollectedMoney(),
    listTopProducts(),
    findRecentOrders(),
    getStoreQueue(),
  ]);

  return {
    customers,
    activeProducts,
    lowStockProducts,
    categories,
    orders,
    sales: { grossOrderValue, ...money },
    topProducts,
    recentOrders: recentOrders.map(toAdminOrderSummary),
    queue: { count: queue.count, next: queue.next && toAdminOrderSummary(queue.next) },
  };
}

/**
 * Sales per day or month in Dhaka. Order value belongs to the day of the order, and collected
 * money to the day on which it arrived. Periods without sales are included with zeros.
 */
async function listSales({ groupBy, from, to }: SalesQuery): Promise<SalesPeriod[]> {
  const range = toDateRange(from, to);
  const getPeriod = (field: string) => ({
    $dateToString: { date: field, format: PERIOD_FORMATS[groupBy], timezone: DHAKA_TIME_ZONE },
  });

  const [orders, payments] = await Promise.all([
    OrderModel.aggregate<{ _id: string; orderCount: number; total: number }>([
      { $match: { ...SALES_FILTER, createdAt: range } },
      {
        $group: {
          _id: getPeriod('$createdAt'),
          orderCount: { $sum: 1 },
          total: { $sum: '$grandTotal' },
        },
      },
    ]),
    PaymentModel.aggregate<{ _id: string; total: number }>([
      { $match: { status: 'paid', paidAt: range } },
      { $group: { _id: getPeriod('$paidAt'), total: { $sum: '$amount' } } },
    ]),
  ]);

  const ordersByPeriod = new Map(orders.map((group) => [group._id, group]));
  const paymentsByPeriod = new Map(payments.map((group) => [group._id, group]));

  return listPeriods(from, to, groupBy).map((period) => ({
    period,
    orderCount: ordersByPeriod.get(period)?.orderCount ?? 0,
    grossOrderValue: ordersByPeriod.get(period)?.total ?? 0,
    collected: paymentsByPeriod.get(period)?.total ?? 0,
  }));
}

function sumPeriods(periods: SalesPeriod[]): SalesTotals {
  return periods.reduce<SalesTotals>(
    (totals, period) => ({
      orderCount: totals.orderCount + period.orderCount,
      grossOrderValue: totals.grossOrderValue + period.grossOrderValue,
      collected: totals.collected + period.collected,
    }),
    { orderCount: 0, grossOrderValue: 0, collected: 0 },
  );
}

/** Sales of a range, and the totals of the equally long range just before it for comparison. */
export async function getSales(query: SalesQuery) {
  const previousRange = {
    ...query,
    from: addDays(query.from, -countDays(query.from, query.to)),
    to: addDays(query.from, -1),
  };
  const [periods, previousPeriods] = await Promise.all([
    listSales(query),
    listSales(previousRange),
  ]);

  return {
    from: query.from,
    to: query.to,
    periods,
    totals: sumPeriods(periods),
    previousTotals: sumPeriods(previousPeriods),
  };
}
