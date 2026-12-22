import { z } from 'zod';
import { addressSchema, nameSchema, phoneSchema } from './user.schema.js';

export const MAX_SAVED_ADDRESSES = 5;

export const savedAddressSchema = addressSchema.extend({
  label: z.string().trim().min(1, 'Enter a name, such as Office.').max(30),
  name: nameSchema,
  phone: phoneSchema,
});

export type SavedAddressInput = z.infer<typeof savedAddressSchema>;
