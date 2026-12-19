import { startOfDhakaDay, toDhakaDay } from './dhaka-time.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** A time between two moments. Null means that this side is open. */
export interface Period {
  startsAt: Date | null;
  /** The first moment after the period. */
  endsAt: Date | null;
}

/** Both days are included, as people expect from "from Monday until Friday". */
export function endOfDhakaDay(day: string): Date {
  return new Date(startOfDhakaDay(day).getTime() + DAY_MS);
}

/** The last day of a period that ends at this moment. */
export function getLastDay(endsAt: Date): string {
  return toDhakaDay(new Date(endsAt.getTime() - 1));
}

export function isWithin({ startsAt, endsAt }: Period, now: Date): boolean {
  return (!startsAt || startsAt <= now) && (!endsAt || endsAt > now);
}
