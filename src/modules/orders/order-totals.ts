import { calculateDiscount } from '../coupons/discount.js';

export interface PricedLine {
  regularPrice: number;
  /** The current selling price. */
  unitPrice: number;
  quantity: number;
}

export interface DeliveryRule {
  deliveryCharge: number;
  freeDeliveryThreshold: number | null;
}

/** All amounts are whole paisa. */
export interface OrderTotals {
  itemsSubtotal: number;
  /** Already part of the subtotal, so it is shown but never subtracted. */
  productSavings: number;
  /** The discount of a coupon on the items. */
  discount: number;
  deliveryCharge: number;
  grandTotal: number;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

export function calculateItemTotals(
  lines: PricedLine[],
): Pick<OrderTotals, 'itemsSubtotal' | 'productSavings'> {
  return {
    itemsSubtotal: sum(lines.map(({ unitPrice, quantity }) => unitPrice * quantity)),
    productSavings: sum(
      lines.map(({ regularPrice, unitPrice, quantity }) => (regularPrice - unitPrice) * quantity),
    ),
  };
}

/** The only calculation of an order total. Quote and order placement both use it. */
export function calculateOrderTotals(
  lines: PricedLine[],
  rule: DeliveryRule,
  coupon?: Parameters<typeof calculateDiscount>[0] | null,
): OrderTotals {
  const { itemsSubtotal, productSavings } = calculateItemTotals(lines);
  const discount = coupon ? calculateDiscount(coupon, itemsSubtotal) : 0;
  const payableForItems = itemsSubtotal - discount;

  const isDeliveryFree =
    rule.freeDeliveryThreshold !== null && payableForItems >= rule.freeDeliveryThreshold;
  const deliveryCharge = isDeliveryFree ? 0 : rule.deliveryCharge;

  return {
    itemsSubtotal,
    productSavings,
    discount,
    deliveryCharge,
    grandTotal: payableForItems + deliveryCharge,
  };
}
