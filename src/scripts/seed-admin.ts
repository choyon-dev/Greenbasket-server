import mongoose from 'mongoose';
import { z } from 'zod';
import { connectDatabase } from '../config/database.js';
import { loadEnv } from '../config/env.js';
import { createLogger } from '../config/logger.js';
import { createAuthentication } from '../integrations/better-auth/better-auth.js';
import { newIdentitySchema } from '../modules/auth/auth.schema.js';
import { getStoreName } from '../modules/settings/settings.service.js';
import { setUpAdmin } from '../modules/users/admin-setup.js';

const adminEnvSchema = z
  .object({ ADMIN_NAME: z.string(), ADMIN_EMAIL: z.string(), ADMIN_PASSWORD: z.string() })
  .transform((env) => ({
    name: env.ADMIN_NAME,
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
  }))
  .pipe(newIdentitySchema);

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);
const input = adminEnvSchema.safeParse(process.env);

if (!input.success) {
  const problems = input.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Please correct the ADMIN_ variables:\n${problems.join('\n')}`);
}

await connectDatabase(env.MONGODB_URI);
const { identityProvider } = await createAuthentication({
  config: env,
  // The script creates an account with a password. It never signs in with Google.
  getGoogle: () => Promise.resolve(null),
  client: mongoose.connection.getClient(),
  logger,
  getEmailSender: () => Promise.resolve(null),
  getStoreName,
});
const admin = await setUpAdmin(identityProvider, input.data, {
  promoteExisting: process.argv.includes('--promote-existing'),
  resetPassword: process.argv.includes('--reset-password'),
});
logger.info({ userId: admin.id, email: admin.email }, 'Administrator is ready');

// Better Auth may still be checking its indexes in the background. Closing the connection under it
// would print a misleading error, so the process ends instead.
process.exit(0);
