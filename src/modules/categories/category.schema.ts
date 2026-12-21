import { z } from 'zod';
import {
  idListSchema,
  imageUrlSchema,
  objectIdSchema,
  slugSchema,
} from '../../shared/validation/common-schemas.js';
import { CATEGORY_COLOURS } from './category-colour.js';
import { MAX_CATEGORY_DEPTH } from './category-tree.js';

/** Products shown first on the page of a category. */
export const MAX_CATEGORY_PICKS = 4;

/** Search engines cut longer texts. */
const SEO_TITLE_LENGTH = 70;
const SEO_DESCRIPTION_LENGTH = 160;

/** An empty text means "nothing", as in a cleared field. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((text) => (text === '' ? null : text))
    .optional();

const fields = {
  name: z.string().trim().min(2).max(80),
  /** Created from the name when it is not sent. */
  slug: slugSchema.optional(),
  /** Null puts the category at the top of the tree. */
  parentId: objectIdSchema.nullable().optional(),
  description: optionalText(300),
  imageUrl: imageUrlSchema.nullable().optional(),
  /** Null takes the colour of the parent. */
  colour: z.enum(CATEGORY_COLOURS).nullable().optional(),
  isActive: z.boolean().optional(),
  headline: optionalText(120),
  about: optionalText(2000),
  pickIds: z
    .array(objectIdSchema)
    .max(MAX_CATEGORY_PICKS, `Choose up to ${MAX_CATEGORY_PICKS} products.`)
    .refine((ids) => new Set(ids).size === ids.length, 'Choose every product only once.')
    .optional(),
  seoTitle: optionalText(SEO_TITLE_LENGTH),
  seoDescription: optionalText(SEO_DESCRIPTION_LENGTH),
};

export const createCategorySchema = z.strictObject(fields);

export const updateCategorySchema = z
  .strictObject(fields)
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Send at least one field to update.');

/** The new order of the children of one parent, or of the top of the tree. */
export const arrangeCategoriesSchema = idListSchema.extend({
  parentId: objectIdSchema.nullable().default(null),
});

/** `/api/categories/by-path/rice-grains/rice` */
export const categoryPathSchema = z.object({
  path: z.array(slugSchema).min(1).max(MAX_CATEGORY_DEPTH),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
