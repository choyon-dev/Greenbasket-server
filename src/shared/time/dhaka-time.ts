const DHAKA_OFFSET = '+06:00';
export const DHAKA_TIME_ZONE = 'Asia/Dhaka';

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: DHAKA_TIME_ZONE });

/** The calendar day in Dhaka, as YYYY-MM-DD. */
export function toDhakaDay(date: Date): string {
  return dayFormat.format(date);
}

/** The moment at which a YYYY-MM-DD day starts in Dhaka. Bangladesh has no daylight saving time. */
export function startOfDhakaDay(day: string): Date {
  return new Date(`${day}T00:00:00${DHAKA_OFFSET}`);
}
