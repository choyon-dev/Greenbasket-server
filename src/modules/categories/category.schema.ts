import { z } from 'zod';
import { imageUrlSchema, slugSchema } from '../../shared/validation/common-schemas.js';
import { CATEGORY_COLOURS } from './category-colour.js';

const fields = {
  name: z.string().trim().min(2).max(80),
  /** Created from the name when it is not sent. */
  slug: slugSchema.optional(),
  description: z.string().trim().min(1).max(300).nullable().optional(),
  imageUrl: imageUrlSchema.nullable().optional(),
  colour: z.enum(CATEGORY_COLOURS).optional(),
  isActive: z.boolean().optional(),
};

export const createCategorySchema = z.strictObject(fields);

export const updateCategorySchema = z
  .strictObject(fields)
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Send at least one field to update.');

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
