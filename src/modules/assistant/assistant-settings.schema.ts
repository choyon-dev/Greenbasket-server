import { z } from 'zod';
import {
  ASSISTANT_LANGUAGES,
  ASSISTANT_PROVIDERS,
  ASSISTANT_TONES,
} from './assistant-settings.model.js';

export const MAX_FAQS = 20;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((text) => text || null);

export const assistantSettingsInputSchema = z.strictObject({
  isEnabled: z.boolean(),
  name: optionalText(40),
  greeting: optionalText(300),
  notes: optionalText(2000),
  faqs: z
    .array(
      z.strictObject({
        question: z.string().trim().min(3).max(200),
        answer: z.string().trim().min(1).max(600),
      }),
    )
    .max(MAX_FAQS),
  tone: z.enum(ASSISTANT_TONES),
  language: z.enum(ASSISTANT_LANGUAGES),
  provider: z.enum(ASSISTANT_PROVIDERS),
  usesFallback: z.boolean(),
});

export type AssistantSettingsInput = z.infer<typeof assistantSettingsInputSchema>;

export const updateAssistantSettingsSchema = assistantSettingsInputSchema
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Send at least one field to update.');
