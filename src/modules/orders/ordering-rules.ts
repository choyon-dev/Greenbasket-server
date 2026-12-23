import { conflict } from '../../shared/errors/app-error.js';
import { formatTaka } from '../../shared/text/money.js';
import type { StoreSettings } from '../settings/settings.model.js';
import type { PlaceOrderInput } from './order.schema.js';

type OrderingSettings = Pick<
  StoreSettings,
  | 'isAcceptingOrders'
  | 'pausedMessage'
  | 'acceptsCashOnDelivery'
  | 'acceptsCardPayment'
  | 'minimumOrderAmount'
>;

export const DEFAULT_PAUSED_MESSAGE =
  'The shop is not taking orders right now. Please come back later.';

/** The rules of the store settings that decide whether an order may be placed. */
export function assertCanOrder(
  settings: OrderingSettings,
  itemsSubtotal: number,
  paymentMethod: PlaceOrderInput['paymentMethod'],
): void {
  if (!settings.isAcceptingOrders) {
    throw conflict(settings.pausedMessage ?? DEFAULT_PAUSED_MESSAGE, 'ORDERS_PAUSED');
  }
  if (paymentMethod === 'cod' && !settings.acceptsCashOnDelivery) {
    throw conflict(
      'Cash on delivery is not available. Please pay by card.',
      'PAYMENT_METHOD_UNAVAILABLE',
    );
  }
  if (paymentMethod !== 'cod' && !settings.acceptsCardPayment) {
    throw conflict(
      'Card payment is not available. Please pay on delivery.',
      'PAYMENT_METHOD_UNAVAILABLE',
    );
  }
  const minimum = settings.minimumOrderAmount;
  if (minimum !== null && itemsSubtotal < minimum) {
    throw conflict(
      `The smallest order is ${formatTaka(minimum)}. Add ${formatTaka(minimum - itemsSubtotal)} more.`,
      'BELOW_MINIMUM_ORDER',
    );
  }
}
