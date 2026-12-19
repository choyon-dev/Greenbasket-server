import { z } from 'zod';
import { nameSchema } from '../users/user.schema.js';

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(128, 'Use at most 128 characters.')
  .regex(/[A-Z]/, 'Include an uppercase letter.')
  .regex(/[a-z]/, 'Include a lowercase letter.')
  .regex(/\d/, 'Include a number.');

/** Input of the script that creates the administrator. */
export const newIdentitySchema = z.strictObject({
  name: nameSchema,
  email: z.email('Enter a valid email address.').max(254).toLowerCase(),
  password: passwordSchema,
});
