import { z } from 'zod';
import {
  imageUrlSchema,
  objectIdSchema,
  shopPathSchema,
} from '../../shared/validation/common-schemas.js';
import { HOME_SECTION_KEYS } from './home-content.model.js';

/** There are this many places around the bag. */
export const MAX_BAG_PRODUCTS = 8;

const headingSchema = z.string().trim().min(2).max(80);

const textItemsSchema = z
  .array(z.strictObject({ title: headingSchema, text: z.string().trim().min(2).max(200) }))
  .min(2)
  .max(6);

const hasNoRepetition = (values: string[]) => new Set(values).size === values.length;

const productIdsSchema = (max: number) =>
  z
    .array(objectIdSchema)
    .max(max)
    .refine(hasNoRepetition, { message: 'Choose every product only once.' });

export const updateHomeContentSchema = z
  .strictObject({
    heroSlides: z
      .array(
        z.strictObject({
          heading: headingSchema,
          text: z.string().trim().max(300),
          imageUrl: imageUrlSchema.nullable(),
          imageAlt: z.string().trim().max(150),
          buttonLabel: z.string().trim().min(2).max(40),
          link: shopPathSchema,
        }),
      )
      .min(1)
      .max(3),
    /** Always the complete list, because its order is the order on the page. */
    sections: z
      .array(
        z.strictObject({
          key: z.enum(HOME_SECTION_KEYS),
          heading: headingSchema,
          isVisible: z.boolean(),
        }),
      )
      .length(HOME_SECTION_KEYS.length)
      .refine((sections) => hasNoRepetition(sections.map(({ key }) => key)), {
        message: 'Send every section once.',
      }),
    bagProductIds: productIdsSchema(MAX_BAG_PRODUCTS),
    featuredProductIds: productIdsSchema(12),
    benefits: textItemsSchema,
    orderSteps: textItemsSchema,
    assistantQuestions: z
      .array(z.string().trim().min(2).max(120))
      .min(2)
      .max(6)
      .refine(hasNoRepetition, { message: 'Write every question only once.' }),
  })
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Send at least one field to update.');

export type UpdateHomeContentInput = z.infer<typeof updateHomeContentSchema>;
