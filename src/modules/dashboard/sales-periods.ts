import { startOfDhakaDay } from '../../shared/time/dhaka-time.js';

export type SalesGrouping = 'day' | 'month';

/** MongoDB date formats that produce the same names as `listPeriods`. */
export const PERIOD_FORMATS: Record<SalesGrouping, string> = { day: '%Y-%m-%d', month: '%Y-%m' };

const DAY_MS = 24 * 60 * 60 * 1000;

/** Plain calendar arithmetic on YYYY-MM-DD, independent of any time zone. */
export function addDays(day: string, count: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY_MS).toISOString().slice(0, 10);
}

export function countDays(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / DAY_MS + 1;
}

/** Every day (2026-12-19) or month (2026-12) between two days, including both ends. */
export function listPeriods(from: string, to: string, groupBy: SalesGrouping): string[] {
  const periods = new Set<string>();
  for (let day = from; day <= to; day = addDays(day, 1)) {
    periods.add(groupBy === 'day' ? day : day.slice(0, 7));
  }
  return [...periods];
}

/** The moments in which a range of Dhaka days starts and ends. */
export function toDateRange(from: string, to: string): { $gte: Date; $lt: Date } {
  return { $gte: startOfDhakaDay(from), $lt: startOfDhakaDay(addDays(to, 1)) };
}
