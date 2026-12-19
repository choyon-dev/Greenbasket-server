import { z } from 'zod';
import {
  imageUrlSchema,
  objectIdSchema,
  shopPathSchema,
} from '../../shared/validation/common-schemas.js';
import { HOME_SECTION_KEYS } from './home-content.model.js';

const headingSchema = z.string().trim().min(2).max(80);

const textItemsSchema = z
  .array(z.strictObject({ title: headingSchema, text: z.string().trim().min(2).max(200) }))
  .min(2)
  .max(6);

const hasNoRepetition = (values: string[]) => new Set(values).size === values.length;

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
    featuredProductIds: z
      .array(objectIdSchema)
      .max(12)
      .refine(hasNoRepetition, { message: 'Choose every product only once.' }),
    benefits: textItemsSchema,
    orderSteps: textItemsSchema,
  })
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Send at least one field to update.');

export type UpdateHomeContentInput = z.infer<typeof updateHomeContentSchema>;
