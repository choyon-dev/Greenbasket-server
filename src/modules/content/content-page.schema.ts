import { z } from 'zod';
import {
  imageUrlSchema,
  MAX_SLUG_LENGTH,
  paginationFields,
  slugSchema,
} from '../../shared/validation/common-schemas.js';
import type { ContentKind } from './content-page.model.js';

const sharedFields = {
  title: z.string().trim().min(2).max(120),
  body: z.string().trim().min(1).max(20_000),
  /** Created from the title when it is not sent. */
  slug: slugSchema.optional(),
  isPublished: z.boolean().optional(),
};

const pageSchema = z.strictObject({ ...sharedFields, showInFooter: z.boolean().optional() });

const postSchema = z.strictObject({
  ...sharedFields,
  excerpt: z.string().trim().min(1).max(300).nullable().optional(),
  coverImageUrl: imageUrlSchema.nullable().optional(),
  /** A later moment publishes the post by itself. */
  publishedAt: z.iso
    .datetime({ offset: true })
    .transform((text) => new Date(text))
    .nullable()
    .optional(),
});

type ContentInput = z.infer<typeof pageSchema> | z.infer<typeof postSchema>;
export type CreateContentInput = ContentInput;
export type UpdateContentInput = Partial<ContentInput>;

export function parseNewContent(kind: ContentKind, body: unknown): CreateContentInput {
  return kind === 'page' ? pageSchema.parse(body) : postSchema.parse(body);
}

export function parseContentChanges(kind: ContentKind, body: unknown): UpdateContentInput {
  const schema: z.ZodType<UpdateContentInput> =
    kind === 'page' ? pageSchema.partial() : postSchema.partial();
  return schema
    .refine((input) => Object.keys(input).length > 0, 'Send at least one field to update.')
    .parse(body);
}

export const contentSlugParamsSchema = z.object({ slug: z.string().min(1).max(MAX_SLUG_LENGTH) });

export const postQuerySchema = z.object(paginationFields);

export const adminContentQuerySchema = z.object({
  ...paginationFields,
  search: z.string().trim().max(100).default(''),
});

export type AdminContentQuery = z.infer<typeof adminContentQuerySchema>;
