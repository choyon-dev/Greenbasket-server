import type { Request } from 'express';
import { z } from 'zod';
import { createSlug } from '../text/slug.js';

const MAX_PAGE_SIZE = 48;
const MAX_AMOUNT = 100_000_000;

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ID.');

/** Money in whole paisa: ৳1 is 100. The upper bound catches typing mistakes. */
export const amountSchema = z.int().min(0).max(MAX_AMOUNT);

export const imageUrlSchema = z
  .url({ protocol: /^https$/, error: 'Enter a valid https image URL.' })
  .max(500);

/** A path inside the shop. Addresses of other websites, also without a protocol, are refused. */
export const shopPathSchema = z
  .string()
  .trim()
  .max(300)
  .regex(/^\/(?![/\\])[^\s\\]*$/, 'Enter a path in this shop that starts with /, such as /shop.');

/** Long enough for the longest product name together with its unit. */
export const MAX_SLUG_LENGTH = 180;

export const slugSchema = z
  .string()
  .max(MAX_SLUG_LENGTH)
  .regex(
    /^[\p{Ll}\p{Lo}\p{M}\p{N}]+(?:-[\p{Ll}\p{Lo}\p{M}\p{N}]+)*$/u,
    'Use lowercase letters, numbers and single hyphens.',
  );

/** Creates a slug from a name. A name without letters or numbers is a validation error. */
export function generateSlug(name: string): string {
  return z.object({ slug: slugSchema }).parse({ slug: createSlug(name) }).slug;
}

/** Spread into the query schema of every list route. */
export const paginationFields = {
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(12),
};

/** A query flag such as `?inStock=true`. */
export const booleanQuerySchema = z.enum(['true', 'false']).transform((value) => value === 'true');

/** The IDs of a complete list in their new order. */
export const idListSchema = z.strictObject({
  ids: z
    .array(objectIdSchema)
    .min(1)
    .max(500)
    .refine((ids) => new Set(ids).size === ids.length, 'Send every ID only once.'),
});

const idParamsSchema = z.object({ id: objectIdSchema });

export function parseIdParam(req: Request): string {
  return idParamsSchema.parse(req.params).id;
}
