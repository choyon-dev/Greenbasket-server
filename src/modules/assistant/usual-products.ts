/** The products of past orders, enough to see what a customer buys again and again. */
export interface PastOrder {
  items: readonly { productId: string; name: string; quantity: number }[];
}

export interface UsualPurchase {
  productId: string;
  name: string;
  orderCount: number;
  /** The quantity of the newest order with it. */
  usualQuantity: number;
}

/** Bought at least this often, so one order does not make a habit. */
const MIN_ORDERS = 2;
const MAX_USUAL = 12;

/** Products in two or more orders, the most frequent first. Orders arrive newest first. */
export function findUsualPurchases(orders: readonly PastOrder[]): UsualPurchase[] {
  const purchases = new Map<string, UsualPurchase>();
  for (const { items } of orders) {
    for (const { productId, name, quantity } of items) {
      const known = purchases.get(productId);
      if (known) known.orderCount += 1;
      else purchases.set(productId, { productId, name, orderCount: 1, usualQuantity: quantity });
    }
  }
  return [...purchases.values()]
    .filter(({ orderCount }) => orderCount >= MIN_ORDERS)
    .sort((a, b) => b.orderCount - a.orderCount)
    .slice(0, MAX_USUAL);
}
