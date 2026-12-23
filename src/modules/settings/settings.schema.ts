import { z } from 'zod';
import { CATEGORY_COLOURS } from '../categories/category-colour.js';
import { amountSchema, imageUrlSchema } from '../../shared/validation/common-schemas.js';

const optionalText = (max: number) => z.string().trim().min(1).max(max).nullable();

/** Send null to clear an optional value. */
export const updateSettingsSchema = z
  .strictObject({
    storeName: z.string().trim().min(2).max(80),
    shortDescription: optionalText(200),
    logoUrl: imageUrlSchema.nullable(),
    brandColour: z.enum(CATEGORY_COLOURS),
    contact: z.strictObject({
      email: z.email().max(254).nullable(),
      phone: optionalText(30),
      address: optionalText(300),
    }),
    businessHours: optionalText(200),
    supportInfo: optionalText(1000),
    socialLinks: z
      .array(
        z.strictObject({
          label: z.string().trim().min(1).max(30),
          url: z.url({ protocol: /^https$/ }).max(300),
        }),
      )
      .max(10),
    deliveryCharge: amountSchema,
    freeDeliveryThreshold: amountSchema.min(1).nullable(),
    deliveryAreas: z.array(z.string().trim().min(1).max(80)).max(100),
    deliveryNote: optionalText(500),
    acceptsCashOnDelivery: z.boolean(),
    acceptsCardPayment: z.boolean(),
    isAcceptingOrders: z.boolean(),
    pausedMessage: optionalText(300),
    minimumOrderAmount: amountSchema.min(1).nullable(),
    notificationEmail: z.email().max(254).nullable(),
    defaultLowStockThreshold: z.int().min(0).max(100_000),
  })
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Send at least one field to update.');

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
