import { z } from 'zod';

/** One model to start with, and two for the case that it fails. */
export const MAX_ASSISTANT_MODELS = 3;

/** Model names separated by commas. The first answers; the next is used when one fails. */
const modelListSchema = z
  .string()
  .transform((names) =>
    names
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean),
  )
  .refine((names) => names.length > 0, 'Choose at least one model.')
  .refine(
    (names) => names.length <= MAX_ASSISTANT_MODELS,
    `Choose at most ${MAX_ASSISTANT_MODELS} models.`,
  );

/**
 * The outside services that the administrator can set up in the dashboard, or that can be set in
 * the environment. The names of the fields are the names of the environment variables.
 */
export const INTEGRATION_SCHEMAS = {
  stripe: z.strictObject({
    // Real payments are outside the scope of this project, so a live key is refused.
    STRIPE_SECRET_KEY: z.string().regex(/^(?:sk|rk)_test_/, 'Use a key of the Stripe test mode.'),
    /** Without it, payments are confirmed only when the customer returns to the shop. */
    STRIPE_WEBHOOK_SECRET: z
      .string()
      .regex(/^whsec_/, 'Use the signing secret of the webhook. It starts with whsec_.')
      .optional(),
  }),
  openrouter: z.strictObject({
    OPENROUTER_API_KEY: z.string().min(1),
    /** One or more model names, separated by commas. The next one is used when one fails. */
    OPENROUTER_MODELS: modelListSchema,
  }),
  anthropic: z.strictObject({
    ANTHROPIC_API_KEY: z
      .string()
      .regex(/^sk-ant-/, 'Use an API key from the Claude Console. It starts with sk-ant-.'),
    ANTHROPIC_MODELS: modelListSchema,
  }),
  cloudinary: z.strictObject({
    CLOUDINARY_CLOUD_NAME: z.string().min(1),
    CLOUDINARY_API_KEY: z.string().min(1),
    CLOUDINARY_API_SECRET: z.string().min(1),
  }),
  google: z.strictObject({
    GOOGLE_CLIENT_ID: z
      .string()
      .regex(
        /\.apps\.googleusercontent\.com$/,
        'Use the client ID of a web client. It ends with .apps.googleusercontent.com.',
      ),
    GOOGLE_CLIENT_SECRET: z.string().min(1),
  }),
  brevo: z.strictObject({
    BREVO_API_KEY: z.string().min(1),
    /** A sender address that is confirmed at Brevo. */
    EMAIL_FROM: z.email('Enter the sender address that you confirmed at Brevo.'),
  }),
} as const;

export type IntegrationName = keyof typeof INTEGRATION_SCHEMAS;
export const INTEGRATION_NAMES = Object.keys(INTEGRATION_SCHEMAS) as IntegrationName[];

/** Values as they were entered, by field name. */
export type RawValues = Partial<Record<string, string>>;

export type IntegrationConfig<Name extends IntegrationName> = z.output<
  (typeof INTEGRATION_SCHEMAS)[Name]
>;

export type GoogleConfig = IntegrationConfig<'google'>;
export type StripeConfig = IntegrationConfig<'stripe'>;
export type OpenRouterConfig = IntegrationConfig<'openrouter'>;
export type AnthropicConfig = IntegrationConfig<'anthropic'>;
export type CloudinaryConfig = IntegrationConfig<'cloudinary'>;
export type BrevoConfig = IntegrationConfig<'brevo'>;
