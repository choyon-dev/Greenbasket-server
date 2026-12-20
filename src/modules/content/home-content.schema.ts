import { z } from 'zod';
import { objectIdSchema } from '../../shared/validation/common-schemas.js';
import { HOME_SECTION_KEYS } from './home-content.model.js';

/** More would not fit on one row of a computer. */
export const MAX_AISLES = 8;

const headingSchema = z.string().trim().min(2).max(80);

const textItemsSchema = z
  .array(z.strictObject({ title: headingSchema, text: z.string().trim().min(2).max(200) }))
  .min(2)
  .max(6);

const hasNoRepetition = (values: string[]) => new Set(values).size === values.length;

export const updateHomeContentSchema = z
  .strictObject({
    /** Always the complete list, because its order is the order on the page. */
    aisles: z
      .array(
        z.strictObject({
          categoryId: objectIdSchema,
          productId: objectIdSchema.nullable(),
          /** Short, because it fills the whole width of the screen. */
          heading: z.string().trim().max(20),
          text: z.string().trim().max(120),
        }),
      )
      .max(MAX_AISLES)
      .refine((aisles) => hasNoRepetition(aisles.map(({ categoryId }) => categoryId)), {
        message: 'Choose every category only once.',
      }),
    aisleSlides: z.strictObject({
      isAutomatic: z.boolean(),
      /** Shorter would not leave enough time to read. */
      seconds: z.int().min(3).max(15),
    }),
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
    assistantQuestions: z
      .array(z.string().trim().min(2).max(120))
      .min(2)
      .max(6)
      .refine(hasNoRepetition, { message: 'Write every question only once.' }),
  })
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Send at least one field to update.');

export type UpdateHomeContentInput = z.infer<typeof updateHomeContentSchema>;
