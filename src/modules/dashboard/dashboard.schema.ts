import { z } from 'zod';
import { toDhakaDay } from '../../shared/time/dhaka-time.js';
import { addDays, countDays } from './sales-periods.js';

const MAX_DAYS = { day: 92, month: 1100 } as const;
const DEFAULT_DAYS = { day: 30, month: 365 } as const;

/** Without dates, the range ends today. */
export const salesQuerySchema = z
  .object({
    groupBy: z.enum(['day', 'month']).default('day'),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .transform(({ groupBy, from, to = toDhakaDay(new Date()) }) => ({
    groupBy,
    from: from ?? addDays(to, 1 - DEFAULT_DAYS[groupBy]),
    to,
  }))
  .refine(({ from, to }) => from <= to, {
    path: ['from'],
    message: 'The first day cannot be after the last day.',
  })
  .refine(({ groupBy, from, to }) => countDays(from, to) <= MAX_DAYS[groupBy], {
    path: ['from'],
    message: 'This period is too long.',
  });

export type SalesQuery = z.infer<typeof salesQuerySchema>;
