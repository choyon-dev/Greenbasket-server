import type { ProposedAction } from './assistant-model.js';

/** A reply with more buttons than this is hard to read. */
export const MAX_ACTIONS = 3;
/** A suggestion, not a wholesale order. The customer can still change the cart. */
export const MAX_SUGGESTED_QUANTITY = 20;
const MAX_CART_ITEMS = 20;
const MAX_REVIEW_TEXT = 1000;

/** What the server sent to the model, and so the only things an action may point at. */
export interface ActionTargets {
  /** Stock of every product that the model saw and the shop still sells. */
  stock: ReadonlyMap<string, number>;
  orders: ReadonlyMap<
    string,
    { id: string; items: readonly { productId: string; name: string; quantity: number }[] }
  >;
  reviewable: ReadonlySet<string>;
}

export type ResolvedAction =
  | {
      type: 'cart';
      /** Null for a list of suggestions, or the order that is bought again. */
      fromOrderNumber: string | null;
      items: { productId: string; quantity: number }[];
      /** Names of products of the order that the shop cannot sell now. */
      unavailable: string[];
    }
  | { type: 'order'; orderId: string; orderNumber: string }
  | { type: 'review'; productId: string; rating: number | null; text: string };

function toQuantity(wanted: number, stock: number): number {
  const whole = Number.isFinite(wanted) ? Math.round(wanted) : 1;
  return Math.max(1, Math.min(whole, stock, MAX_SUGGESTED_QUANTITY));
}

function resolveCart(
  items: { productId: string; quantity: number }[],
  { stock }: ActionTargets,
): ResolvedAction | null {
  const seen = new Set<string>();
  const valid = items.flatMap(({ productId, quantity }) => {
    const available = stock.get(productId) ?? 0;
    if (available === 0 || seen.has(productId)) return [];
    seen.add(productId);
    return [{ productId, quantity: toQuantity(quantity, available) }];
  });
  if (valid.length === 0) return null;
  return {
    type: 'cart',
    fromOrderNumber: null,
    items: valid.slice(0, MAX_CART_ITEMS),
    unavailable: [],
  };
}

function resolveReorder(orderNumber: string, { stock, orders }: ActionTargets) {
  const order = orders.get(orderNumber);
  if (!order) return null;
  const items: { productId: string; quantity: number }[] = [];
  const unavailable: string[] = [];
  for (const { productId, name, quantity } of order.items) {
    const available = stock.get(productId) ?? 0;
    if (available === 0) unavailable.push(name);
    else items.push({ productId, quantity: Math.min(quantity, available) });
  }
  if (items.length === 0) return null;
  return { type: 'cart' as const, fromOrderNumber: orderNumber, items, unavailable };
}

function resolveOne(action: ProposedAction, targets: ActionTargets): ResolvedAction | null {
  switch (action.type) {
    case 'add_to_cart':
      return resolveCart(action.items, targets);
    case 'reorder':
      return resolveReorder(action.orderNumber, targets);
    case 'open_order': {
      const order = targets.orders.get(action.orderNumber);
      return order ? { type: 'order', orderId: order.id, orderNumber: action.orderNumber } : null;
    }
    case 'write_review': {
      if (!targets.reviewable.has(action.productId)) return null;
      const { rating } = action;
      const isRating = Number.isInteger(rating) && rating !== null && rating >= 1 && rating <= 5;
      return {
        type: 'review',
        productId: action.productId,
        rating: isRating ? rating : null,
        text: action.text.trim().slice(0, MAX_REVIEW_TEXT),
      };
    }
  }
}

/** Identifies an action, so the same button never appears twice. */
function getKey(action: ResolvedAction): string {
  if (action.type === 'cart') return `cart:${action.fromOrderNumber ?? ''}`;
  if (action.type === 'order') return `order:${action.orderNumber}`;
  return `review:${action.productId}`;
}

/**
 * Keeps only actions that point at what the server offered: products that the shop sells, orders
 * and reviews of this customer. Quantities are capped by stock. Everything else is dropped.
 */
export function resolveActions(
  proposed: readonly ProposedAction[],
  targets: ActionTargets,
): ResolvedAction[] {
  const keys = new Set<string>();
  const resolved: ResolvedAction[] = [];
  for (const action of proposed) {
    const result = resolveOne(action, targets);
    if (!result || keys.has(getKey(result))) continue;
    keys.add(getKey(result));
    resolved.push(result);
    if (resolved.length === MAX_ACTIONS) break;
  }
  return resolved;
}
