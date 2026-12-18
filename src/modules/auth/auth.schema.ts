import { z } from 'zod';
import { nameSchema } from '../users/user.schema.js';

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(128, 'Use at most 128 characters.')
  .regex(/[A-Z]/, 'Include an uppercase letter.')
  .regex(/[a-z]/, 'Include a lowercase letter.')
  .regex(/\d/, 'Include a number.');

/** Strict on purpose: a submitted role is rejected instead of ignored. */
export const registerSchema = z.strictObject({
  name: nameSchema,
  email: z.email('Enter a valid email address.').max(254).toLowerCase(),
  password: passwordSchema,
});
