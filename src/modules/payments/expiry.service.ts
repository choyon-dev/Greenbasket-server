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

/**
 * Settles attempts whose notification never came, and then cancels orders that ran out of time.
 * An order waits for its open attempts, so stock is held for at most about 60 minutes.
 */
export async function cleanUpPayments(
  gateway: PaymentGateway,
  logger: Logger,
  now = new Date(),
): Promise<void> {
  const oldAttempts = await PaymentModel.find({
    provider: 'sslcommerz',
    status: 'pending',
    createdAt: { $lte: new Date(now.getTime() - ATTEMPT_LIFETIME_MS) },
  })
    .sort({ updatedAt: 1 })
    .limit(BATCH_SIZE);

  await forEachSafely(oldAttempts, logger, ({ transactionId }) =>
    closeAttempt(gateway, logger, { tran_id: transactionId }),
  );

  const expiredOrders = await OrderModel.find({
    status: 'pending',
    paymentStatus: { $ne: 'paid' },
    paymentExpiresAt: { $type: 'date', $lte: now },
  })
    .sort({ paymentExpiresAt: 1 })
    .limit(BATCH_SIZE);

  await forEachSafely(expiredOrders, logger, ({ _id }) => expireUnpaidOrder(_id));
}
