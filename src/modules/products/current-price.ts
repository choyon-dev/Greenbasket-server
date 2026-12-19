import { isWithin } from '../../shared/time/period.js';
import type { Product } from './product.model.js';

type PriceFields = Pick<Product, 'regularPrice' | 'sellingPrice' | 'offerStartsAt' | 'offerEndsAt'>;

/**
 * What a customer pays at this moment. An offer counts only inside its period. The price is worked
 * out for every request and never changed by a timer, so it is right even after a pause of the
 * server.
 */
export function getCurrentPrice(product: PriceFields, now: Date): number {
  const { offerStartsAt: startsAt, offerEndsAt: endsAt } = product;
  return isWithin({ startsAt, endsAt }, now) ? product.sellingPrice : product.regularPrice;
}

/** The same rule inside the database, for filters and sorting. A test compares the two. */
export function createCurrentPriceExpression(now: Date) {
  return {
    $cond: [
      {
        $and: [
          // A missing start is smaller than every date.
          { $lte: ['$offerStartsAt', now] },
          { $or: [{ $not: ['$offerEndsAt'] }, { $gt: ['$offerEndsAt', now] }] },
        ],
      },
      '$sellingPrice',
      '$regularPrice',
    ],
  };
}
