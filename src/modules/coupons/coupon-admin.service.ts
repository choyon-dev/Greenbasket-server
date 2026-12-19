import { conflict, invalidField, notFound } from '../../shared/errors/app-error.js';
import { getSkip, type Page } from '../../shared/http/pagination.js';
import { createSearchFilter } from '../../shared/text/search.js';
import { startOfDhakaDay, toDhakaDay } from '../../shared/time/dhaka-time.js';
import { endOfDhakaDay, getLastDay } from '../../shared/time/period.js';
import { OrderModel } from '../orders/order.model.js';
import { CouponModel, type Coupon, type CouponDocument } from './coupon.model.js';
import type { CouponQuery, CreateCouponInput, UpdateCouponInput } from './coupon.schema.js';
import { getCouponState } from './discount.js';

const MAX_PERCENT = 100;

/** The days of the request as the moments that are stored. */
function toFields({ startsOn, endsOn, ...fields }: UpdateCouponInput) {
  return {
    ...fields,
    ...(startsOn !== undefined && { startsAt: startsOn ? startOfDhakaDay(startsOn) : null }),
    ...(endsOn !== undefined && { endsAt: endsOn ? endOfDhakaDay(endsOn) : null }),
  };
}

/** Checked on the finished coupon, because a request may contain only some of the fields. */
function assertValid({ type, value, startsAt, endsAt }: CouponDocument): void {
  if (type === 'percent' && value > MAX_PERCENT) {
    throw invalidField('value', 'A discount cannot be above 100 percent.');
  }
  if (startsAt && endsAt && startsAt >= endsAt) {
    throw invalidField('endsOn', 'The coupon cannot end before it starts.');
  }
}

export async function listCoupons(query: CouponQuery): Promise<Page<CouponDocument>> {
  const filter = createSearchFilter<Coupon>(query.search, ['code']);
  const [items, totalItems] = await Promise.all([
    CouponModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(getSkip(query))
      .limit(query.limit),
    CouponModel.countDocuments(filter),
  ]);
  return { items, totalItems };
}

export async function getCoupon(id: string): Promise<CouponDocument> {
  const coupon = await CouponModel.findById(id);
  if (!coupon) throw notFound('This coupon does not exist.');
  return coupon;
}

export async function createCoupon(input: CreateCouponInput): Promise<CouponDocument> {
  const coupon = new CouponModel(toFields(input));
  assertValid(coupon);
  return coupon.save();
}

export async function updateCoupon(id: string, input: UpdateCouponInput): Promise<CouponDocument> {
  const coupon = await getCoupon(id);
  coupon.set(toFields(input));
  assertValid(coupon);
  return coupon.save();
}

/** Orders refer to their coupon, so a used one can only be switched off. */
export async function deleteCoupon(id: string): Promise<CouponDocument> {
  if (await OrderModel.exists({ couponId: id })) {
    throw conflict('Orders used this coupon. Switch it off instead.', 'COUPON_IN_USE');
  }
  const deleted = await CouponModel.findByIdAndDelete(id);
  if (!deleted) throw notFound('This coupon does not exist.');
  return deleted;
}

export function toAdminCoupon(coupon: CouponDocument) {
  const { startsAt, endsAt } = coupon;
  return {
    id: coupon.id,
    code: coupon.code,
    type: coupon.type,
    value: coupon.value,
    minSubtotal: coupon.minSubtotal,
    maxDiscount: coupon.maxDiscount,
    startsOn: startsAt && toDhakaDay(startsAt),
    endsOn: endsAt && getLastDay(endsAt),
    usageLimit: coupon.usageLimit,
    limitPerCustomer: coupon.limitPerCustomer,
    usedCount: coupon.usedCount,
    isActive: coupon.isActive,
    state: getCouponState(coupon, new Date()),
  };
}
