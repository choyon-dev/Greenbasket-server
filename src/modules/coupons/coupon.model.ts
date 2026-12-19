import { model, Schema, type HydratedDocument, type Types } from 'mongoose';

export const COUPON_TYPES = ['percent', 'amount'] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

export interface Coupon {
  /** Capital letters, so that the spelling of the customer does not matter. */
  code: string;
  type: CouponType;
  /** Whole percent, or an amount in paisa. */
  value: number;
  /** Amounts are whole paisa. Null means that there is no such limit. */
  minSubtotal: number | null;
  maxDiscount: number | null;
  startsAt: Date | null;
  /** The first moment after the last day. */
  endsAt: Date | null;
  usageLimit: number | null;
  limitPerCustomer: number | null;
  /** Orders that use the coupon and are not cancelled. */
  usedCount: number;
  isActive: boolean;
  createdAt: Date;
}

export type CouponDocument = HydratedDocument<Coupon>;

const limit = { type: Number, default: null, min: 1 };

const couponSchema = new Schema<Coupon>(
  {
    code: { type: String, required: true, unique: true },
    type: { type: String, enum: COUPON_TYPES, required: true },
    value: { type: Number, required: true, min: 1 },
    minSubtotal: limit,
    maxDiscount: limit,
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    usageLimit: limit,
    limitPerCustomer: limit,
    usedCount: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const CouponModel = model<Coupon>('Coupon', couponSchema);

/** One order that uses a coupon. Removed when the order is cancelled. */
export interface CouponUse {
  couponId: Types.ObjectId;
  customerId: Types.ObjectId;
  orderId: Types.ObjectId;
}

const couponUseSchema = new Schema<CouponUse>(
  {
    couponId: { type: Schema.Types.ObjectId, ref: 'Coupon', required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
couponUseSchema.index({ couponId: 1, customerId: 1 });

export const CouponUseModel = model<CouponUse>('CouponUse', couponUseSchema, 'couponUses');
