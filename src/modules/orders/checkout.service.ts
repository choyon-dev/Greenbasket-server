import type { ClientSession, Types } from 'mongoose';
import { AppError, conflict } from '../../shared/errors/app-error.js';
import { getCartLines, type CartIssue, type CartLine } from '../cart/cart.service.js';
import type { CouponDocument } from '../coupons/coupon.model.js';
import { findUsableCoupon } from '../coupons/coupon-use.service.js';
import {
  calculateItemTotals,
  calculateOrderTotals,
  type DeliveryRule,
  type OrderTotals,
} from './order-totals.js';

interface Checkout {
  lines: CartLine[];
  totals: OrderTotals;
  coupon: CouponDocument | null;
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
  couponCode: string | null,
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

  const pricedLines = lines.map(({ product, quantity, unitPrice }) => ({
    regularPrice: product.regularPrice,
    unitPrice,
    quantity,
  }));
  const { itemsSubtotal } = calculateItemTotals(pricedLines);
  const coupon = couponCode
    ? await findUsableCoupon(couponCode, customerId, itemsSubtotal, session)
    : null;
  return { lines, totals: calculateOrderTotals(pricedLines, deliveryRule, coupon), coupon };
}

export function toQuote({ lines, totals, coupon }: Checkout) {
  return {
    items: lines.map(({ product, quantity, unitPrice }) => ({
      productId: product.id,
      name: product.name,
      unit: product.unit,
      regularPrice: product.regularPrice,
      unitPrice,
      quantity,
      lineTotal: unitPrice * quantity,
    })),
    ...totals,
    couponCode: coupon?.code ?? null,
  };
}
