import type { Types } from 'mongoose';
import type { Logger } from '../../config/logger.js';
import { expireUnpaidOrder } from '../orders/order-lifecycle.service.js';
import { OrderModel } from '../orders/order.model.js';
import type { PaymentGateway } from './payment-gateway.js';
import { PaymentModel } from './payment.model.js';
import { closeAttempt } from './settlement.service.js';

const ATTEMPT_LIFETIME_MS = 30 * 60_000;
const BATCH_SIZE = 50;

async function forEachSafely<Item extends { id: string }>(
  items: Item[],
  logger: Logger,
  action: (item: Item) => Promise<unknown>,
): Promise<void> {
  for (const item of items) {
    try {
      await action(item);
    } catch (error) {
      // One bad record must not stop the others. It is tried again on the next run.
      logger.error({ err: error, recordId: item.id }, 'Payment clean-up failed for one record');
    }
  }
}

/** Attempts that should end: they are old, or their order was cancelled in the meantime. */
async function findAttemptsToClose(now: Date) {
  const attempts = await PaymentModel.find({ provider: 'stripe', status: 'pending' })
    .sort({ createdAt: 1 })
    .limit(BATCH_SIZE);
  const cancelledOrders = await OrderModel.find({
    _id: { $in: attempts.map(({ orderId }) => orderId) },
    status: 'cancelled',
  }).select('_id');

  const cancelledIds = new Set(cancelledOrders.map((order) => order.id));
  return attempts.filter(
    ({ createdAt, orderId }) =>
      now.getTime() - createdAt.getTime() >= ATTEMPT_LIFETIME_MS ||
      cancelledIds.has(orderId.toString()),
  );
}

/**
 * Settles attempts whose notification never came, closes payment pages that must not be used any
 * more, and then cancels orders that ran out of time. An order waits for its open attempts, so
 * stock is held for at most about 60 minutes. Returns the orders that may have changed.
 */
export async function cleanUpPayments(
  gateway: PaymentGateway,
  logger: Logger,
  now = new Date(),
): Promise<Types.ObjectId[]> {
  const attempts = await findAttemptsToClose(now);
  await forEachSafely(attempts, logger, (payment) => closeAttempt(gateway, logger, payment));

  const expiredOrders = await OrderModel.find({
    status: 'pending',
    paymentStatus: { $ne: 'paid' },
    paymentExpiresAt: { $type: 'date', $lte: now },
  })
    .sort({ paymentExpiresAt: 1 })
    .limit(BATCH_SIZE);

  await forEachSafely(expiredOrders, logger, ({ _id }) => expireUnpaidOrder(_id));
  return [...attempts.map(({ orderId }) => orderId), ...expiredOrders.map(({ _id }) => _id)];
}
