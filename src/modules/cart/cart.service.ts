import mongoose, { type ClientSession, type Types } from 'mongoose';
import { conflict, notFound } from '../../shared/errors/app-error.js';
import {
  calculateOrderTotals,
  type DeliveryRule,
  type PricedLine,
} from '../orders/order-totals.js';
import { getVisibleProductFilter } from '../products/catalogue.service.js';
import { getCurrentPrice } from '../products/current-price.js';
import { ProductModel, type ProductDocument } from '../products/product.model.js';
import { CartModel, type CartDocument } from './cart.model.js';
import { MAX_CART_ITEMS, type CartItemInput } from './cart.schema.js';

export type CartIssue = 'unavailable' | 'insufficient_stock';

export interface CartLine {
  product: ProductDocument;
  quantity: number;
  /** The price at the moment in which the cart was read. Totals and orders use this one value. */
  unitPrice: number;
  /** Why this line blocks checkout, or null. */
  issue: CartIssue | null;
}

async function getCart(customerId: Types.ObjectId): Promise<CartDocument> {
  return CartModel.findOneAndUpdate(
    { customerId },
    {},
    { upsert: true, returnDocument: 'after', timestamps: false },
  );
}

/** Applies a change to the latest cart. Simultaneous changes are repeated, so none is lost. */
async function changeCart(
  customerId: Types.ObjectId,
  change: (cart: CartDocument) => void,
): Promise<CartLine[]> {
  await getCart(customerId);

  const cart = await mongoose.connection.transaction(async (session) => {
    const current = await CartModel.findOne({ customerId }, undefined, { session }).orFail();
    change(current);
    return current.save({ session });
  });
  return readLines(cart.items);
}

/** Combines cart items with current product data. */
async function readLines(
  items: readonly { productId: Types.ObjectId; quantity: number }[],
  session?: ClientSession,
): Promise<CartLine[]> {
  const productIds = items.map(({ productId }) => productId);
  const options = { session };
  // Sequential, because one session cannot run operations in parallel.
  const products = await ProductModel.find({ _id: { $in: productIds } }, undefined, options);
  const visible = await ProductModel.find(
    { $and: [await getVisibleProductFilter(), { _id: { $in: productIds } }] },
    undefined,
    options,
  ).select('_id');

  const productsById = new Map(products.map((product) => [product.id, product]));
  const visibleIds = new Set(visible.map((product) => product.id));

  const now = new Date();
  return items.flatMap(({ productId, quantity }) => {
    const product = productsById.get(productId.toString());
    if (!product) return [];

    let issue: CartIssue | null = null;
    if (!visibleIds.has(product.id)) issue = 'unavailable';
    else if (product.stock < quantity) issue = 'insufficient_stock';
    return [{ product, quantity, unitPrice: getCurrentPrice(product, now), issue }];
  });
}

export async function getCartLines(
  customerId: Types.ObjectId,
  session?: ClientSession,
): Promise<CartLine[]> {
  const cart = session
    ? await CartModel.findOne({ customerId }, undefined, { session })
    : await getCart(customerId);
  return cart ? readLines(cart.items, session) : [];
}

/**
 * Prices the cart that a guest keeps in the browser, and stores nothing. Products that visitors may
 * not see are reported only by ID, so that nobody can read the name of a draft.
 */
export async function previewGuestCart(
  guestItems: CartItemInput[],
): Promise<{ lines: CartLine[]; missingProductIds: string[] }> {
  const all = await readLines(
    guestItems.map(({ productId, quantity }) => ({
      productId: new mongoose.Types.ObjectId(productId),
      quantity,
    })),
  );
  const lines = all.filter(({ issue }) => issue !== 'unavailable');
  const foundIds = new Set(lines.map(({ product }) => product.id));
  return {
    lines,
    missingProductIds: guestItems
      .map(({ productId }) => productId)
      .filter((id) => !foundIds.has(id.toLowerCase())),
  };
}

async function findVisibleProduct(productId: string): Promise<ProductDocument> {
  const product = await ProductModel.findOne({
    $and: [await getVisibleProductFilter(), { _id: productId }],
  });
  if (!product) throw notFound('This product is not available.');
  return product;
}

function assertEnoughStock({ name, stock }: ProductDocument, quantity: number): void {
  if (quantity > stock) {
    const message = stock === 0 ? `${name} is out of stock.` : `Only ${stock} of ${name} left.`;
    throw conflict(message, 'INSUFFICIENT_STOCK');
  }
}

function findItem(cart: CartDocument, productId: string) {
  return cart.items.find((item) => item.productId.equals(productId));
}

/** Adds to the quantity that is already in the cart. */
export async function addCartItem(
  customerId: Types.ObjectId,
  { productId, quantity }: CartItemInput,
): Promise<CartLine[]> {
  const product = await findVisibleProduct(productId);

  return changeCart(customerId, (cart) => {
    const item = findItem(cart, productId);
    const newQuantity = (item?.quantity ?? 0) + quantity;
    assertEnoughStock(product, newQuantity);

    if (item) {
      item.quantity = newQuantity;
      return;
    }
    if (cart.items.length >= MAX_CART_ITEMS) {
      throw conflict(`A cart can hold ${MAX_CART_ITEMS} different products.`, 'CART_FULL');
    }
    cart.items.push({ productId: product._id, quantity });
  });
}

export async function setCartItemQuantity(
  customerId: Types.ObjectId,
  { productId, quantity }: CartItemInput,
): Promise<CartLine[]> {
  const product = await findVisibleProduct(productId);
  assertEnoughStock(product, quantity);

  return changeCart(customerId, (cart) => {
    const item = findItem(cart, productId);
    if (!item) throw notFound('This product is not in your cart.');
    item.quantity = quantity;
  });
}

export function removeCartItem(customerId: Types.ObjectId, productId: string): Promise<CartLine[]> {
  return changeCart(customerId, (cart) => {
    cart.items = cart.items.filter((item) => !item.productId.equals(productId));
  });
}

export function clearCart(customerId: Types.ObjectId): Promise<CartLine[]> {
  return changeCart(customerId, (cart) => {
    cart.items = [];
  });
}

/**
 * Adds a guest cart after login. Keeps the larger quantity instead of the sum, so a repeated
 * request changes nothing. Skips products that are unavailable or sold out.
 */
export async function mergeGuestCart(
  customerId: Types.ObjectId,
  guestItems: CartItemInput[],
): Promise<{ lines: CartLine[]; skippedProductIds: string[] }> {
  const products = await ProductModel.find({
    $and: [
      await getVisibleProductFilter(),
      { _id: { $in: guestItems.map(({ productId }) => productId) }, stock: { $gt: 0 } },
    ],
  });
  const productsById = new Map(products.map((product) => [product.id, product]));

  let skippedProductIds: string[] = [];
  const lines = await changeCart(customerId, (cart) => {
    // Reset here, because a conflicting change makes this function run again.
    skippedProductIds = [];

    for (const { productId, quantity } of guestItems) {
      const product = productsById.get(productId.toLowerCase());
      const item = findItem(cart, productId);

      if (!product || (!item && cart.items.length >= MAX_CART_ITEMS)) {
        skippedProductIds.push(productId);
        continue;
      }

      const merged = Math.min(Math.max(item?.quantity ?? 0, quantity), product.stock);
      if (item) item.quantity = merged;
      else cart.items.push({ productId: product._id, quantity: merged });
    }
  });
  return { lines, skippedProductIds };
}

/** An empty cart has nothing to deliver. */
function getTotals(payable: PricedLine[], deliveryRule: DeliveryRule) {
  if (payable.length === 0) {
    return { itemsSubtotal: 0, productSavings: 0, deliveryCharge: 0, estimatedTotal: 0 };
  }
  const { itemsSubtotal, productSavings, deliveryCharge, grandTotal } = calculateOrderTotals(
    payable,
    deliveryRule,
  );
  return { itemsSubtotal, productSavings, deliveryCharge, estimatedTotal: grandTotal };
}

/**
 * The cart as customers see it. Delivery and the total use the same calculation as checkout, but
 * without a coupon, which is chosen there.
 */
export function toCart(lines: CartLine[], deliveryRule: DeliveryRule) {
  // An unavailable product cannot be bought, so it must not raise the total.
  const payable = lines
    .filter(({ issue }) => issue !== 'unavailable')
    .map(({ product, quantity, unitPrice }) => ({
      regularPrice: product.regularPrice,
      unitPrice,
      quantity,
    }));

  return {
    items: lines.map(({ product, quantity, unitPrice, issue }) => ({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      imageUrl: product.images[0]?.url ?? null,
      cutoutUrl: product.cutoutUrl,
      unit: product.unit,
      regularPrice: product.regularPrice,
      unitPrice,
      quantity,
      lineTotal: unitPrice * quantity,
      availableStock: issue === 'unavailable' ? 0 : product.stock,
      issue,
    })),
    itemCount: lines.reduce((count, { quantity }) => count + quantity, 0),
    ...getTotals(payable, deliveryRule),
    canCheckout: lines.length > 0 && lines.every(({ issue }) => issue === null),
  };
}
