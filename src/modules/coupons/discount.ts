import { isWithin } from '../../shared/time/period.js';
import type { Coupon } from './coupon.model.js';

/** One taka. An order with nothing to pay would need its own rules for payment. */
const SMALLEST_REST = 100;

/** The discount on the items in whole paisa, rounded down. */
export function calculateDiscount(
  { type, value, maxDiscount }: Pick<Coupon, 'type' | 'value' | 'maxDiscount'>,
  itemsSubtotal: number,
): number {
  const wanted = type === 'percent' ? Math.floor((itemsSubtotal * value) / 100) : value;
  const allowed = Math.min(wanted, maxDiscount ?? wanted, itemsSubtotal - SMALLEST_REST);
  return Math.max(allowed, 0);
}

export type CouponState = 'active' | 'scheduled' | 'ended' | 'used_up' | 'off';

/** The one definition of whether a coupon works now. */
export function getCouponState(
  { isActive, usageLimit, usedCount, startsAt, endsAt }: Coupon,
  now: Date,
): CouponState {
  if (!isActive) return 'off';
  if (usageLimit !== null && usedCount >= usageLimit) return 'used_up';
  if (isWithin({ startsAt, endsAt }, now)) return 'active';
  return startsAt && startsAt > now ? 'scheduled' : 'ended';
}
