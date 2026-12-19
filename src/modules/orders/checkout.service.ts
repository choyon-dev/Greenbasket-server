import type { ClientSession, Types } from 'mongoose';
import { AppError, conflict } from '../../shared/errors/app-error.js';
import { getCartLines, type CartIssue, type CartLine } from '../cart/cart.service.js';
import { calculateOrderTotals, type DeliveryRule, type OrderTotals } from './order-totals.js';

interface Checkout {
  lines: CartLine[];
  totals: OrderTotals;
}

function assertNoIssue(
  lines: CartLine[],
  issue: CartIssue,
  code: string,
  message: string,
  describe: (line: CartLine) => string,
): void {
  const affected = lines.filter((line) => line.issue === issue);
  if (affected.length === 0) return;

  const details = affected.map((line) => ({ field: line.product.id, message: describe(line) }));
  throw new AppError(409, code, message, details);
}

/** Checks the cart against current products and calculates what the customer would pay now. */
export async function prepareCheckout(
  customerId: Types.ObjectId,
  deliveryRule: DeliveryRule,
  session?: ClientSession,
): Promise<Checkout> {
  const lines = await getCartLines(customerId, session);
  if (lines.length === 0) throw conflict('Your cart is empty.', 'CART_EMPTY');

  assertNoIssue(
    lines,
    'unavailable',
    'ITEMS_UNAVAILABLE',
    'Some items are no longer available. Remove them to continue.',
    ({ product }) => `${product.name} is no longer available.`,
  );
  assertNoIssue(
    lines,
    'insufficient_stock',
    'INSUFFICIENT_STOCK',
    'Some items do not have enough stock. Change the quantity to continue.',
    ({ product }) => `Only ${product.stock} of ${product.name} left.`,
  );

  const totals = calculateOrderTotals(
    lines.map(({ product, quantity }) => ({
      regularPrice: product.regularPrice,
      unitPrice: product.sellingPrice,
      quantity,
    })),
    deliveryRule,
  );
  return { lines, totals };
}

export function toQuote({ lines, totals }: Checkout) {
  return {
    items: lines.map(({ product, quantity }) => ({
      productId: product.id,
      name: product.name,
      unit: product.unit,
      regularPrice: product.regularPrice,
      unitPrice: product.sellingPrice,
      quantity,
      lineTotal: product.sellingPrice * quantity,
    })),
    ...totals,
  };
}
