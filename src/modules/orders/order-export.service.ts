import { AppError } from '../../shared/errors/app-error.js';
import { createCsv } from '../../shared/text/csv.js';
import { DHAKA_TIME_ZONE } from '../../shared/time/dhaka-time.js';
import { createAdminOrderFilter } from './order-admin.service.js';
import { OrderModel, type OrderDocument } from './order.model.js';
import type { AdminOrderQuery } from './order.schema.js';

const MAX_ORDERS = 10_000;
const PAISA_PER_TAKA = 100;

/** Gives 2026-03-10 14:05, which spreadsheet programs understand as a date. */
const timeFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: DHAKA_TIME_ZONE,
  dateStyle: 'short',
  timeStyle: 'short',
});

const COLUMNS: [title: string, getValue: (order: OrderDocument) => string | number][] = [
  ['Order', ({ orderNumber }) => orderNumber],
  ['Date', ({ createdAt }) => timeFormat.format(createdAt)],
  ['Status', ({ status }) => status],
  ['Payment method', ({ paymentMethod }) => paymentMethod],
  ['Payment status', ({ paymentStatus }) => paymentStatus],
  ['Customer', ({ delivery }) => delivery.name],
  ['Phone', ({ delivery }) => delivery.phone],
  ['Email', ({ customerEmail }) => customerEmail],
  ['Address', ({ delivery }) => delivery.addressLine],
  ['Area', ({ delivery }) => delivery.area],
  ['City', ({ delivery }) => delivery.city],
  [
    'Items',
    ({ items }) =>
      items.map(({ name, unit, quantity }) => `${quantity} x ${name} (${unit})`).join('; '),
  ],
  ['Items total (BDT)', ({ itemsSubtotal }) => itemsSubtotal / PAISA_PER_TAKA],
  ['Discount (BDT)', ({ discount }) => discount / PAISA_PER_TAKA],
  ['Delivery (BDT)', ({ deliveryCharge }) => deliveryCharge / PAISA_PER_TAKA],
  ['Total (BDT)', ({ grandTotal }) => grandTotal / PAISA_PER_TAKA],
];

/** All orders that match the filters of the list, as a file for a spreadsheet program. */
export async function exportOrders(
  query: AdminOrderQuery,
): Promise<{ csv: string; orderCount: number }> {
  const filter = createAdminOrderFilter(query);
  const orders = await OrderModel.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(MAX_ORDERS + 1);
  if (orders.length > MAX_ORDERS) {
    throw new AppError(
      400,
      'EXPORT_TOO_LARGE',
      'These are more than 10,000 orders. Please choose a shorter period.',
    );
  }

  const csv = createCsv(
    COLUMNS.map(([title]) => title),
    orders.map((order) => COLUMNS.map(([, getValue]) => getValue(order))),
  );
  return { csv, orderCount: orders.length };
}
