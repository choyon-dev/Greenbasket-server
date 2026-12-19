import { z } from 'zod';

const cloudinarySchema = z.object({
  CLOUDINARY_CLOUD_NAME: z.string(),
  CLOUDINARY_API_KEY: z.string(),
  CLOUDINARY_API_SECRET: z.string(),
});

const stripeSchema = z.object({
  // Real payments are outside the scope of this project, so a live key is refused.
  STRIPE_SECRET_KEY: z.string().regex(/^(?:sk|rk)_test_/, 'Use a key of the Stripe test mode'),
  /** Without it, payments are confirmed only when the customer returns to the shop. */
  STRIPE_WEBHOOK_SECRET: z
    .string()
    .regex(/^whsec_/, 'Use the signing secret of the webhook')
    .optional(),
});

const googleSchema = z.object({
  GOOGLE_CLIENT_ID: z.string(),
  GOOGLE_CLIENT_SECRET: z.string(),
});

const brevoSchema = z.object({
  BREVO_API_KEY: z.string(),
  /** A sender address that is confirmed at Brevo. */
  EMAIL_FROM: z.email(),
});

const openrouterSchema = z.object({
  OPENROUTER_API_KEY: z.string(),
  /** One or more model names, separated by commas. The next one is used when one fails. */
  OPENROUTER_MODELS: z
    .string()
    .transform((names) =>
      names
        .split(',')
        .map((name) => name.trim())
        .filter(Boolean),
    )
    .refine((names) => names.length > 0, 'Enter at least one model name'),
});

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  CLIENT_URL: z.url().transform((value) => new URL(value).origin),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'Must be a MongoDB connection string'),
  /** Signs session cookies. Changing it signs everybody out. */
  BETTER_AUTH_SECRET: z.string().min(32, 'Use at least 32 random characters'),
});

export type CloudinaryConfig = z.infer<typeof cloudinarySchema>;
export type BrevoConfig = z.infer<typeof brevoSchema>;
export type GoogleConfig = z.infer<typeof googleSchema>;
export type OpenRouterConfig = z.infer<typeof openrouterSchema>;
export type StripeConfig = z.infer<typeof stripeSchema>;

export type Env = z.infer<typeof envSchema> & {
  /** These are undefined when the feature is not configured. */
  cloudinary?: CloudinaryConfig;
  stripe?: StripeConfig;
  openrouter?: OpenRouterConfig;
  google?: GoogleConfig;
  brevo?: BrevoConfig;
};

/** An optional service is configured when any of its secrets is set. Then all of it must be valid. */
function parseOptionalGroup<Schema extends z.ZodObject>(
  schema: Schema,
  secrets: (keyof Schema['shape'] & string)[],
  source: NodeJS.ProcessEnv,
) {
  const isConfigured = secrets.some((name) => source[name] !== undefined);
  return (isConfigured ? schema : schema.optional()).safeParse(isConfigured ? source : undefined);
}

/** Reads and validates configuration. Error messages name the variables but never print values. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // A copied .env.example contains empty values. They mean "not set".
  const values = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));

  const env = envSchema.safeParse(values);
  const cloudinary = parseOptionalGroup(
    cloudinarySchema,
    ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'],
    values,
  );
  const stripe = parseOptionalGroup(stripeSchema, ['STRIPE_SECRET_KEY'], values);
  const google = parseOptionalGroup(
    googleSchema,
    ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    values,
  );
  const brevo = parseOptionalGroup(brevoSchema, ['BREVO_API_KEY'], values);
  const openrouter = parseOptionalGroup(openrouterSchema, ['OPENROUTER_API_KEY'], values);

  const results = [env, cloudinary, stripe, openrouter, google, brevo];
  const problems = results
    .flatMap((result) => result.error?.issues ?? [])
    .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`);
  if (!env.success || problems.length > 0) {
    throw new Error(`Invalid environment variables:\n${problems.join('\n')}`);
  }

  return {
    ...env.data,
    cloudinary: cloudinary.data,
    stripe: stripe.data,
    openrouter: openrouter.data,
    google: google.data,
    brevo: brevo.data,
  };
}
