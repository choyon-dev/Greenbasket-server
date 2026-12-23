import type { Types } from 'mongoose';
import type { Logger } from '../../config/logger.js';
import { formatTaka } from '../../shared/text/money.js';
import { toDhakaDay } from '../../shared/time/dhaka-time.js';
import { canCustomerCancel } from '../orders/order-actions.js';
import { OrderModel, type OrderDocument } from '../orders/order.model.js';
import type { OrderStatus } from '../orders/order-status.js';
import type { PaymentMethod, PaymentStatus } from '../payments/payment.model.js';
import { toPublicProduct } from '../products/product.mapper.js';
import type { ProductDocument } from '../products/product.model.js';
import { ReviewModel } from '../reviews/review.model.js';
import { resolveActions, type ResolvedAction } from './account-actions.js';
import { callModel, loadCatalogue, toAssistantProduct } from './assistant.service.js';
import type {
  AssistantModel,
  AssistantOrder,
  AssistantProduct,
  AssistantTurn,
} from './assistant-model.js';
import { selectProducts } from './product-finder.js';
import { noteUnmetRequest } from './asked-question.service.js';
import { redactPersonalData } from './redact.js';
import { pickLinks, type StoreContext } from './store-context.js';
import { findUsualPurchases } from './usual-products.js';

/** Enough history to see habits and answer about recent orders, and little enough to stay small. */
const MAX_ORDERS = 10;
const MAX_ITEMS_PER_ORDER = 20;
const MAX_TO_REVIEW = 5;
const MAX_PRODUCTS = 40;
const MAX_ALTERNATIVES = 3;
const MAX_CARDS = 8;

const STATUS_WORDS: Record<OrderStatus, string> = {
  pending: 'placed, waiting for the store to confirm it',
  confirmed: 'confirmed',
  processing: 'being prepared',
  ready_for_delivery: 'packed, ready for delivery',
  out_for_delivery: 'out for delivery',
  delivered: 'delivered',
  cancelled: 'cancelled',
};

const PAYMENT_WORDS: Record<PaymentMethod, Partial<Record<PaymentStatus, string>>> = {
  cod: { unpaid: 'cash on delivery', paid: 'cash on delivery, paid' },
  stripe: {
    pending: 'card, waiting for the payment',
    paid: 'card, paid',
    failed: 'card, the payment failed or was cancelled; nothing was charged',
    refunded: 'card, refunded',
  },
};

export interface AccountQuestion {
  message: string;
  history: AssistantTurn[];
  orderNumber: string | null;
}

function describeOrder(order: OrderDocument): AssistantOrder {
  return {
    orderNumber: order.orderNumber,
    placedOn: toDhakaDay(order.createdAt),
    status: STATUS_WORDS[order.status],
    payment: PAYMENT_WORDS[order.paymentMethod][order.paymentStatus] ?? order.paymentStatus,
    total: formatTaka(order.grandTotal),
    canCustomerCancel: canCustomerCancel(order),
    items: order.items.slice(0, MAX_ITEMS_PER_ORDER).map((item) => ({
      productId: item.productId.toString(),
      name: item.name,
      unit: item.unit,
      quantity: item.quantity,
    })),
  };
}

/** Products of the shop in the same category, in stock, as a swap for a sold-out favourite. */
function findAlternatives(
  soldOut: ProductDocument,
  catalogue: readonly ProductDocument[],
): ProductDocument[] {
  return catalogue
    .filter(
      (product) =>
        product.stock > 0 &&
        product.id !== soldOut.id &&
        product.categoryId.equals(soldOut.categoryId),
    )
    .slice(0, MAX_ALTERNATIVES);
}

/**
 * Answers a signed-in customer about the orders, habits and reviews of the account. The model sees
 * order numbers, dates, statuses and products, never who the customer is or where they live. What
 * it proposes comes back as buttons, only for this customer's orders and the shop's products.
 */
export async function answerAccountQuestion(
  model: AssistantModel,
  logger: Logger,
  customerId: Types.ObjectId,
  { message, history, orderNumber }: AccountQuestion,
  context: StoreContext,
) {
  const now = new Date();
  const [catalogue, orders, reviews] = await Promise.all([
    loadCatalogue(),
    OrderModel.find({ customerId }).sort({ createdAt: -1 }).limit(MAX_ORDERS),
    ReviewModel.find({ customerId }, { productId: 1 }),
  ]);
  const { productsById, getCategoryName, searchable } = catalogue;
  const describeProduct = (product: ProductDocument) =>
    toAssistantProduct(product, getCategoryName(product), now);

  const described = orders.map(describeOrder);
  const delivered = described.filter((_, index) => orders[index]?.status === 'delivered');
  const reviewed = new Set(reviews.map(({ productId }) => productId.toString()));

  const usualProducts = findUsualPurchases(
    described.filter((_, index) => orders[index]?.status !== 'cancelled'),
  ).flatMap((purchase) => {
    const product = productsById.get(purchase.productId);
    return product ? [{ ...purchase, isInStock: product.stock > 0 }] : [];
  });
  const productsToReview = [
    ...new Map(
      delivered
        .flatMap(({ items }) => items)
        .filter(({ productId }) => !reviewed.has(productId) && productsById.has(productId))
        .map(({ productId, name }) => [productId, { productId, name }]),
    ).values(),
  ].slice(0, MAX_TO_REVIEW);

  // The question decides most products. Favourites and swaps for sold-out ones are always there.
  const { matches, others } = selectProducts(message, searchable);
  const usualDocuments = usualProducts.flatMap(
    ({ productId }) => productsById.get(productId) ?? [],
  );
  const offered = new Map<string, ProductDocument>();
  for (const product of [
    ...matches.flatMap(({ id }) => productsById.get(id) ?? []),
    ...usualDocuments,
    ...usualDocuments
      .filter(({ stock }) => stock === 0)
      .flatMap((product) => findAlternatives(product, catalogue.products)),
    ...others.flatMap(({ id }) => productsById.get(id) ?? []),
  ]) {
    if (offered.size === MAX_PRODUCTS) break;
    offered.set(product.id, product);
  }
  const products: AssistantProduct[] = [...offered.values()].map(describeProduct);

  const currentOrder = orderNumber
    ? (described.find((order) => order.orderNumber === orderNumber) ?? null)
    : null;

  const answer = await callModel(logger, () =>
    model.helpWithAccount({
      store: context.store,
      question: redactPersonalData(message),
      history: history.map(({ from, text }) => ({ from, text: redactPersonalData(text) })),
      currentOrderNumber: currentOrder?.orderNumber ?? null,
      orders: described,
      usualProducts,
      productsToReview,
      products,
    }),
  );

  // Products of the orders can be bought again, so their stock counts too.
  const stock = new Map<string, number>();
  for (const id of [
    ...offered.keys(),
    ...described.flatMap(({ items }) => items.map(({ productId }) => productId)),
  ]) {
    const product = productsById.get(id);
    if (product) stock.set(id, product.stock);
  }
  const actions = resolveActions(answer.actions, {
    stock,
    orders: new Map(
      orders.map((order, index) => [
        order.orderNumber,
        { id: order.id, items: described[index]?.items ?? [] },
      ]),
    ),
    reviewable: new Set(productsToReview.map(({ productId }) => productId)),
  });

  await noteUnmetRequest(answer.unmet ?? null, logger);

  const cardIds = [...new Set(answer.productIds)]
    .filter((id) => offered.has(id))
    .slice(0, MAX_CARDS);
  return {
    links: pickLinks(answer.links ?? [], context.links),
    reply: answer.reply,
    products: cardIds.flatMap((id) => {
      const product = offered.get(id);
      return product ? [toPublicProduct(product)] : [];
    }),
    actions: actions.flatMap((action) => toPublicAction(action, productsById, orders) ?? []),
  };
}

/** What the page needs to show an action: complete products, and the address of an order. */
function toPublicAction(
  action: ResolvedAction,
  productsById: ReadonlyMap<string, ProductDocument>,
  orders: readonly OrderDocument[],
) {
  const publicProduct = (id: string) => {
    const product = productsById.get(id);
    return product ? toPublicProduct(product) : null;
  };
  switch (action.type) {
    case 'cart':
      return {
        type: 'cart' as const,
        fromOrderNumber: action.fromOrderNumber,
        items: action.items.flatMap(({ productId, quantity }) => {
          const product = publicProduct(productId);
          return product ? [{ product, quantity }] : [];
        }),
        unavailable: action.unavailable,
      };
    case 'order': {
      const order = orders.find(({ id }) => id === action.orderId);
      return {
        type: 'order' as const,
        orderId: action.orderId,
        orderNumber: action.orderNumber,
        status: order?.status ?? 'pending',
      };
    }
    case 'review': {
      const product = publicProduct(action.productId);
      return (
        product && { type: 'review' as const, product, rating: action.rating, text: action.text }
      );
    }
  }
}
