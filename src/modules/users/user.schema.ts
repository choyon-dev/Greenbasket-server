import { z } from 'zod';
import { imageUrlSchema } from '../../shared/validation/common-schemas.js';

export const nameSchema = z.string().trim().min(2, 'Enter at least 2 characters.').max(80);

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(?:\+?88)?01[3-9]\d{8}$/, 'Enter a valid Bangladeshi mobile number.');

export const addressSchema = z.strictObject({
  addressLine: z.string().trim().min(5).max(200),
  area: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
});

/** Strict on purpose: role, status and email cannot be changed from the profile form. */
export const updateProfileSchema = z
  .strictObject({
    name: nameSchema,
    // Null clears the value.
    phone: phoneSchema.nullable(),
    photoUrl: imageUrlSchema.nullable(),
    address: addressSchema.nullable(),
  })
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Send at least one field to update.');

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
