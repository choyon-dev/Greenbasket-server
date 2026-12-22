import { z } from 'zod';
import {
  amountSchema,
  booleanQuerySchema,
  imageUrlSchema,
  MAX_SLUG_LENGTH,
  objectIdSchema,
  paginationFields,
  slugSchema,
} from '../../shared/validation/common-schemas.js';

const priceSchema = amountSchema.min(1, 'The price must be greater than zero.');
const quantitySchema = z.int().min(0).max(100_000);

export const MAX_NAME_LENGTH = 120;
/** Search engines show about this much. */
export const MAX_SHORT_DESCRIPTION_LENGTH = 160;

const fields = {
  name: z.string().trim().min(2).max(MAX_NAME_LENGTH),
  /** An empty text clears it. */
  shortDescription: z
    .string()
    .trim()
    .max(MAX_SHORT_DESCRIPTION_LENGTH)
    .nullable()
    .transform((text) => (text === '' ? null : text))
    .optional(),
  description: z.string().trim().min(1).max(5000),
  categoryId: objectIdSchema,
  images: z
    .array(z.strictObject({ url: imageUrlSchema, alt: z.string().trim().max(150) }))
    .max(6)
    .optional(),
  cutoutUrl: imageUrlSchema.nullable().optional(),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z\d][A-Z\d_-]{1,39}$/, 'Use 2 to 40 letters, numbers, hyphens or underscores.')
    .nullable()
    .optional(),
  unit: z.string().trim().min(1).max(40),
  regularPrice: priceSchema,
  sellingPrice: priceSchema,
  /** Days in Dhaka. Both are included. Null means that this side is open. */
  offerFrom: z.iso.date().nullable().optional(),
  offerUntil: z.iso.date().nullable().optional(),
  isPublished: z.boolean().optional(),
  isActive: z.boolean().optional(),
};

export const createProductSchema = z.strictObject({
  ...fields,
  /** Created from the name and unit when it is not sent. */
  slug: slugSchema.optional(),
  stock: quantitySchema.default(0),
  /** Taken from the store settings when it is not sent. */
  lowStockThreshold: quantitySchema.optional(),
});

/** Stock is missing on purpose: it changes only through a recorded adjustment. */
export const updateProductSchema = z
  .strictObject({
    ...fields,
    slug: slugSchema,
    lowStockThreshold: quantitySchema,
    /** Brings an archived product back. */
    isArchived: z.literal(false),
  })
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Send at least one field to update.');

export const adminProductQuerySchema = z.object({
  ...paginationFields,
  search: z.string().trim().max(100).default(''),
  categoryId: objectIdSchema.optional(),
  /** `needs_restock` is low or out of stock. */
  stockStatus: z.enum(['in_stock', 'low_stock', 'out_of_stock', 'needs_restock']).optional(),
  isArchived: booleanQuerySchema.default(false),
  sort: z
    .enum(['newest', 'name', 'price_asc', 'price_desc', 'stock_asc', 'stock_desc'])
    .default('newest'),
});

const bulkIds = {
  ids: z
    .array(objectIdSchema)
    .min(1)
    .max(100)
    .refine((ids) => new Set(ids).size === ids.length, 'Send every product only once.'),
};

export const bulkProductSchema = z.discriminatedUnion('action', [
  z.strictObject({ ...bulkIds, action: z.enum(['publish', 'hide', 'archive', 'restore']) }),
  z.strictObject({ ...bulkIds, action: z.literal('move'), categoryId: objectIdSchema }),
]);

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type BulkProductInput = z.infer<typeof bulkProductSchema>;
export type AdminProductQuery = z.infer<typeof adminProductQuerySchema>;

export const productQuerySchema = z
  .object({
    ...paginationFields,
    search: z.string().trim().max(100).default(''),
    /** Category slug. */
    category: z.string().max(MAX_SLUG_LENGTH).optional(),
    minPrice: z.coerce.number().pipe(amountSchema).optional(),
    maxPrice: z.coerce.number().pipe(amountSchema).optional(),
    /** Only `true` filters; `false` means no restriction. */
    inStock: booleanQuerySchema.default(false),
    discounted: booleanQuerySchema.default(false),
    sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
  })
  .refine(
    ({ minPrice, maxPrice }) =>
      minPrice === undefined || maxPrice === undefined || minPrice <= maxPrice,
    { path: ['minPrice'], message: 'The minimum price cannot be above the maximum price.' },
  );

export const productParamsSchema = z.object({ slugOrId: z.string().min(1).max(MAX_SLUG_LENGTH) });

export type ProductQuery = z.infer<typeof productQuerySchema>;
