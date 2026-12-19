import type { ClientSession, Types } from 'mongoose';
import { AppError } from '../../shared/errors/app-error.js';
import { formatTaka } from '../../shared/text/money.js';
import { CouponModel, CouponUseModel, type CouponDocument } from './coupon.model.js';
import { getCouponState } from './discount.js';

function refuse(message: string): AppError {
  return new AppError(409, 'COUPON_NOT_VALID', message, [{ field: 'couponCode', message }]);
}

/**
 * Finds a coupon that this customer can use now. Unknown, future, ended and used-up codes get the
 * same answer, so that nobody learns which codes exist.
 */
export async function findUsableCoupon(
  code: string,
  customerId: Types.ObjectId,
  itemsSubtotal: number,
  session?: ClientSession,
): Promise<CouponDocument> {
  const options = { session };
  const coupon = await CouponModel.findOne({ code }, undefined, options);
  if (!coupon || getCouponState(coupon, new Date()) !== 'active') {
    throw refuse('This code is not valid now.');
  }

  if (coupon.limitPerCustomer !== null) {
    const filter = { couponId: coupon._id, customerId };
    const ownUses = await CouponUseModel.countDocuments(filter, options);
    if (ownUses >= coupon.limitPerCustomer) throw refuse('You have already used this code.');
  }
  if (coupon.minSubtotal !== null && itemsSubtotal < coupon.minSubtotal) {
    throw refuse(`This code needs products for at least ${formatTaka(coupon.minSubtotal)}.`);
  }
  return coupon;
}

/**
 * Counts a use in the transaction of the order. Two orders that use the same coupon at once
 * conflict here. The second one then runs again and sees the new count.
 */
export async function recordCouponUse(
  couponId: Types.ObjectId,
  customerId: Types.ObjectId,
  orderId: Types.ObjectId,
  session: ClientSession,
): Promise<void> {
  await CouponModel.updateOne({ _id: couponId }, { $inc: { usedCount: 1 } }, { session }).orFail();
  await new CouponUseModel({ couponId, customerId, orderId }).save({ session });
}

/** Gives the use of a cancelled order back. Does nothing when there is none, or a second time. */
export async function returnCouponUse(
  orderId: Types.ObjectId,
  session: ClientSession,
): Promise<void> {
  const use = await CouponUseModel.findOneAndDelete({ orderId }, { session });
  if (use) {
    await CouponModel.updateOne({ _id: use.couponId }, { $inc: { usedCount: -1 } }, { session });
  }
}
