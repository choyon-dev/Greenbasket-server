import { z } from 'zod';
import {
  INTEGRATION_NAMES,
  INTEGRATION_SCHEMAS,
  type IntegrationName,
  type RawValues,
} from './integration-schemas.js';

const ENCRYPTION_KEY_BYTES = 32;

const googleSchema = z.object({
  GOOGLE_CLIENT_ID: z.string(),
  GOOGLE_CLIENT_SECRET: z.string(),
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
  /** Encrypts the keys that the administrator saves in the dashboard. */
  SETTINGS_ENCRYPTION_KEY: z
    .base64('Create it with: openssl rand -base64 32')
    .transform((text): Buffer => Buffer.from(text, 'base64'))
    .refine((key) => key.length === ENCRYPTION_KEY_BYTES, 'Create it with: openssl rand -base64 32')
    .optional(),
});

export type GoogleConfig = z.infer<typeof googleSchema>;

export type Env = z.infer<typeof envSchema> & {
  /** Undefined when Google sign-in is not configured. */
  google?: GoogleConfig;
  /** Services that are set in the environment. The dashboard can replace them. */
  integrations: Partial<Record<IntegrationName, RawValues>>;
};

/** The variables of one optional service, or undefined when none of them is set. */
function pickGroup(schema: z.ZodObject, source: NodeJS.ProcessEnv): RawValues | undefined {
  const entries = Object.keys(schema.shape).flatMap((name) => {
    const value = source[name];
    return value === undefined ? [] : [[name, value] as const];
  });
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

/** Reads and validates configuration. Error messages name the variables but never print values. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // A copied .env.example contains empty values. They mean "not set".
  const values = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));

  const env = envSchema.safeParse(values);
  const google = googleSchema.optional().safeParse(pickGroup(googleSchema, values));
  // A service must be complete or absent.
  const integrations = Object.fromEntries(
    INTEGRATION_NAMES.map((name) => [name, pickGroup(INTEGRATION_SCHEMAS[name], values)]),
  ) as Env['integrations'];
  const integrationResults = INTEGRATION_NAMES.map((name) =>
    INTEGRATION_SCHEMAS[name].optional().safeParse(integrations[name]),
  );

  const problems = [env, google, ...integrationResults]
    .flatMap((result) => result.error?.issues ?? [])
    .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`);
  if (!env.success || problems.length > 0) {
    throw new Error(`Invalid environment variables:\n${problems.join('\n')}`);
  }
  return { ...env.data, google: google.data, integrations };
}
