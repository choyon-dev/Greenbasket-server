import mongoose from 'mongoose';
import { AppError, conflict, invalidField } from '../../shared/errors/app-error.js';
import { normalizeName } from '../../shared/text/normalize.js';
import { CartModel } from '../cart/cart.model.js';
import { recordCouponUse } from '../coupons/coupon-use.service.js';
import { changeStock } from '../inventory/inventory.service.js';
import type { PaymentGateway } from '../payments/payment-gateway.js';
import { PaymentModel } from '../payments/payment.model.js';
import { getSettings } from '../settings/settings.service.js';
import type { UserDocument } from '../users/user.model.js';
import { prepareCheckout } from './checkout.service.js';
import { createOrderNumber } from './order-number.js';
import { assertCanOrder } from './ordering-rules.js';
import { OrderModel, type OrderDocument } from './order.model.js';
import type { PlaceOrderInput } from './order.schema.js';

/** How long an unpaid online order keeps its stock and accepts new payment attempts. */
const PAYMENT_WINDOW_MS = 30 * 60_000;

/** The store's own spelling of the area. A store without a list delivers everywhere. */
function findDeliveryArea(area: string, deliveryAreas: string[]): string {
  if (deliveryAreas.length === 0) return area;
  const known = deliveryAreas.find((name) => normalizeName(name) === normalizeName(area));
  if (!known) throw invalidField('delivery.area', `We do not deliver to ${area} yet.`);
  return known;
}

interface PlacedOrder {
  order: OrderDocument;
  /** False when this request repeated an earlier one. */
  isNew: boolean;
}

/** Whether the provider takes this total. Without a provider nothing can be paid online. */
export function canPayOnline(
  grandTotal: number,
  limits: PaymentGateway['limits'] | undefined,
): boolean {
  return limits !== undefined && grandTotal >= limits.min && grandTotal <= limits.max;
}

/**
 * Creates the order, takes the stock and empties the cart in one transaction. A conflict with
 * another customer makes the transaction run again with fresh data, so every step must stay inside.
 */
export async function placeOrder(
  customer: UserDocument,
  input: PlaceOrderInput,
  idempotencyKey: string,
  onlineLimits: PaymentGateway['limits'] | undefined,
): Promise<PlacedOrder> {
  const isOnline = input.paymentMethod !== 'cod';
  if (isOnline && !onlineLimits) {
    throw new AppError(503, 'FEATURE_UNAVAILABLE', 'Online payment is not available.');
  }

  const settings = await getSettings();

  return mongoose.connection.transaction(async (session): Promise<PlacedOrder> => {
    const existing = await OrderModel.findOne(
      { customerId: customer._id, idempotencyKey },
      undefined,
      { session },
    );
    if (existing) return { order: existing, isNew: false };

    const area = findDeliveryArea(input.delivery.area, settings.deliveryAreas);
    const { lines, totals, coupon } = await prepareCheckout(
      customer._id,
      settings,
      input.couponCode,
      session,
    );
    assertCanOrder(settings, totals.itemsSubtotal, input.paymentMethod);
    if (totals.grandTotal !== input.expectedTotal) {
      throw conflict('The total has changed. Please review your order again.', 'QUOTE_CHANGED');
    }

    if (isOnline && !canPayOnline(totals.grandTotal, onlineLimits)) {
      throw conflict(
        'This total cannot be paid online. Please choose cash on delivery.',
        'PAYMENT_NOT_POSSIBLE',
      );
    }

    const now = new Date();
    const order = new OrderModel({
      orderNumber: createOrderNumber(now),
      customerId: customer._id,
      customerEmail: customer.email,
      idempotencyKey,
      items: lines.map(({ product, quantity, unitPrice }) => ({
        productId: product._id,
        name: product.name,
        imageUrl: product.images[0]?.url ?? null,
        unit: product.unit,
        regularPrice: product.regularPrice,
        unitPrice,
        quantity,
        lineTotal: unitPrice * quantity,
      })),
      delivery: { ...input.delivery, area },
      ...totals,
      couponId: coupon?._id ?? null,
      couponCode: coupon?.code ?? null,
      status: 'pending',
      statusHistory: [{ status: 'pending', changedBy: customer._id, changedAt: now }],
      paymentMethod: input.paymentMethod,
      paymentStatus: 'unpaid',
      paymentExpiresAt: isOnline ? new Date(now.getTime() + PAYMENT_WINDOW_MS) : null,
    });

    for (const { productId, quantity } of order.items) {
      await changeStock(
        {
          productId,
          change: -quantity,
          reason: 'order',
          orderId: order._id,
          actorId: customer._id,
        },
        session,
      );
    }

    if (coupon) await recordCouponUse(coupon._id, customer._id, order._id, session);
    await order.save({ session });
    // An online payment gets its record when the customer starts to pay.
    if (!isOnline) {
      await new PaymentModel({
        orderId: order._id,
        provider: 'cod',
        transactionId: `COD-${order.orderNumber}`,
        amount: order.grandTotal,
        status: 'unpaid',
      }).save({ session });
    }
    await CartModel.updateOne({ customerId: customer._id }, { items: [] }, { session });

    return { order, isNew: true };
  });
}
