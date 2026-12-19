import { model, Schema, type HydratedDocument, type Types } from 'mongoose';
import {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  type PaymentMethod,
  type PaymentStatus,
} from '../payments/payment.model.js';
import { ORDER_STATUSES, type OrderStatus } from './order-status.js';
import type { OrderTotals } from './order-totals.js';

/** A copy of the product at the time of the order. Later edits must not change it. */
export interface OrderItem {
  productId: Types.ObjectId;
  name: string;
  imageUrl: string | null;
  unit: string;
  regularPrice: number;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface DeliveryDetails {
  name: string;
  phone: string;
  addressLine: string;
  area: string;
  city: string;
  note: string | null;
}

export interface StatusChange {
  status: OrderStatus;
  /** Null when the system made the change. */
  changedBy: Types.ObjectId | null;
  changedAt: Date;
  reason: string | null;
}

/** Internal. Customers never see notes. */
export interface OrderNote {
  text: string;
  authorId: Types.ObjectId;
  createdAt: Date;
}

export const ORDER_EMAILS = ['received', 'out_for_delivery', 'delivered', 'cancelled'] as const;
export type OrderEmail = (typeof ORDER_EMAILS)[number];

export interface Order extends OrderTotals {
  orderNumber: string;
  /** The coupon behind `discount`, or null. */
  couponId: Types.ObjectId | null;
  couponCode: string | null;
  customerId: Types.ObjectId;
  customerEmail: string;
  /** Sent by the client. A repeated request returns the order that already exists. */
  idempotencyKey: string;
  items: OrderItem[];
  delivery: DeliveryDetails;
  status: OrderStatus;
  statusHistory: StatusChange[];
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  /** Online orders only: the last moment to start a payment. */
  paymentExpiresAt: Date | null;
  /** Set once, when the items went back to stock. */
  stockRestoredAt: Date | null;
  notes: OrderNote[];
  emailsSent: OrderEmail[];
  createdAt: Date;
}

export type OrderDocument = HydratedDocument<Order>;

const amount = { type: Number, required: true, min: 0 };
const text = { type: String, required: true };

const orderSchema = new Schema<Order>(
  {
    orderNumber: { type: String, required: true, unique: true },
    couponId: { type: Schema.Types.ObjectId, ref: 'Coupon', default: null },
    couponCode: { type: String, default: null },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    customerEmail: text,
    idempotencyKey: text,
    items: [
      {
        _id: false,
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        name: text,
        imageUrl: { type: String, default: null },
        unit: text,
        regularPrice: amount,
        unitPrice: amount,
        quantity: { type: Number, required: true, min: 1 },
        lineTotal: amount,
      },
    ],
    delivery: {
      name: text,
      phone: text,
      addressLine: text,
      area: text,
      city: text,
      note: { type: String, default: null },
    },
    itemsSubtotal: amount,
    productSavings: amount,
    discount: amount,
    deliveryCharge: amount,
    grandTotal: amount,
    status: { type: String, enum: ORDER_STATUSES, required: true },
    statusHistory: [
      {
        _id: false,
        status: { type: String, enum: ORDER_STATUSES, required: true },
        changedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
        changedAt: { type: Date, required: true },
        reason: { type: String, default: null },
      },
    ],
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, required: true },
    paymentExpiresAt: { type: Date, default: null },
    stockRestoredAt: { type: Date, default: null },
    notes: {
      type: [
        {
          _id: false,
          text,
          authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
          createdAt: { type: Date, required: true },
        },
      ],
      default: [],
    },
    emailsSent: { type: [{ type: String, enum: ORDER_EMAILS }], default: [] },
  },
  { timestamps: true },
);

orderSchema.index({ customerId: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ customerId: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });
// Finds unpaid online orders for the clean-up job. COD orders are not in this index.
orderSchema.index(
  { paymentExpiresAt: 1 },
  { partialFilterExpression: { paymentExpiresAt: { $type: 'date' }, status: 'pending' } },
);

export const OrderModel = model<Order>('Order', orderSchema);
