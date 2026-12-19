import mongoose from 'mongoose';
import { conflict } from '../../shared/errors/app-error.js';
import { CartModel } from '../cart/cart.model.js';
import { changeStock } from '../inventory/inventory.service.js';
import { PaymentModel } from '../payments/payment.model.js';
import { getSettings } from '../settings/settings.service.js';
import type { UserDocument } from '../users/user.model.js';
import { prepareCheckout } from './checkout.service.js';
import { createOrderNumber } from './order-number.js';
import { OrderModel, type OrderDocument } from './order.model.js';
import type { PlaceOrderInput } from './order.schema.js';

interface PlacedOrder {
  order: OrderDocument;
  /** False when this request repeated an earlier one. */
  isNew: boolean;
}

/**
 * Creates the order, takes the stock and empties the cart in one transaction. A conflict with
 * another customer makes the transaction run again with fresh data, so every step must stay inside.
 */
export async function placeOrder(
  customer: UserDocument,
  input: PlaceOrderInput,
  idempotencyKey: string,
): Promise<PlacedOrder> {
  const settings = await getSettings();

  return mongoose.connection.transaction(async (session): Promise<PlacedOrder> => {
    const existing = await OrderModel.findOne(
      { customerId: customer._id, idempotencyKey },
      undefined,
      { session },
    );
    if (existing) return { order: existing, isNew: false };

    const { lines, totals } = await prepareCheckout(customer._id, settings, session);
    if (totals.grandTotal !== input.expectedTotal) {
      throw conflict('The total has changed. Please review your order again.', 'QUOTE_CHANGED');
    }

    const now = new Date();
    const order = new OrderModel({
      orderNumber: createOrderNumber(now),
      customerId: customer._id,
      customerEmail: customer.email,
      idempotencyKey,
      items: lines.map(({ product, quantity }) => ({
        productId: product._id,
        name: product.name,
        imageUrl: product.images[0]?.url ?? null,
        unit: product.unit,
        regularPrice: product.regularPrice,
        unitPrice: product.sellingPrice,
        quantity,
        lineTotal: product.sellingPrice * quantity,
      })),
      delivery: input.delivery,
      ...totals,
      status: 'pending',
      statusHistory: [{ status: 'pending', changedBy: customer._id, changedAt: now }],
      paymentMethod: input.paymentMethod,
      paymentStatus: 'unpaid',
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

    await order.save({ session });
    await new PaymentModel({
      orderId: order._id,
      provider: 'cod',
      transactionId: `COD-${order.orderNumber}`,
      amount: order.grandTotal,
      status: 'unpaid',
    }).save({ session });
    await CartModel.updateOne({ customerId: customer._id }, { items: [] }, { session });

    return { order, isNew: true };
  });
}
