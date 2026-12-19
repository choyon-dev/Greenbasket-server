import { z } from 'zod';

const cloudinarySchema = z.object({
  CLOUDINARY_CLOUD_NAME: z.string(),
  CLOUDINARY_API_KEY: z.string(),
  CLOUDINARY_API_SECRET: z.string(),
});

const sslcommerzSchema = z.object({
  SSLCOMMERZ_STORE_ID: z.string(),
  SSLCOMMERZ_STORE_PASSWORD: z.string(),
  SSLCOMMERZ_IS_SANDBOX: z.stringbool().default(true),
  /** Public address of this server, for payment notifications. */
  API_PUBLIC_URL: z.url().transform((value) => new URL(value).origin),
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

const geminiSchema = z.object({
  GEMINI_API_KEY: z.string(),
  /** Free-tier models change over time, so the name is configuration. */
  GEMINI_MODEL: z.string(),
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
export type GeminiConfig = z.infer<typeof geminiSchema>;
export type SslcommerzConfig = z.infer<typeof sslcommerzSchema>;

export type Env = z.infer<typeof envSchema> & {
  /** These are undefined when the feature is not configured. */
  cloudinary?: CloudinaryConfig;
  sslcommerz?: SslcommerzConfig;
  gemini?: GeminiConfig;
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
  const sslcommerz = parseOptionalGroup(
    sslcommerzSchema,
    ['SSLCOMMERZ_STORE_ID', 'SSLCOMMERZ_STORE_PASSWORD'],
    values,
  );
  const google = parseOptionalGroup(
    googleSchema,
    ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    values,
  );
  const brevo = parseOptionalGroup(brevoSchema, ['BREVO_API_KEY'], values);
  const gemini = parseOptionalGroup(geminiSchema, ['GEMINI_API_KEY'], values);

  const results = [env, cloudinary, sslcommerz, gemini, google, brevo];
  const problems = results
    .flatMap((result) => result.error?.issues ?? [])
    .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`);
  if (!env.success || problems.length > 0) {
    throw new Error(`Invalid environment variables:\n${problems.join('\n')}`);
  }

  return {
    ...env.data,
    cloudinary: cloudinary.data,
    sslcommerz: sslcommerz.data,
    gemini: gemini.data,
    google: google.data,
    brevo: brevo.data,
  };
}
