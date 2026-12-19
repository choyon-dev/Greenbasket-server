import { randomInt } from 'node:crypto';
import { toDhakaDay } from '../../shared/time/dhaka-time.js';

/** Without I, L, O, 0 and 1, which are easy to confuse when read aloud. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const RANDOM_LENGTH = 6;

/** For example GB-261218-7K4M9P. The random part does not reveal how many orders exist. */
export function createOrderNumber(now: Date): string {
  const day = toDhakaDay(now).slice(2).replaceAll('-', '');
  const random = Array.from(
    { length: RANDOM_LENGTH },
    () => ALPHABET[randomInt(ALPHABET.length)],
  ).join('');
  return `GB-${day}-${random}`;
}
