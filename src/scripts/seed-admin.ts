import mongoose from 'mongoose';
import { z } from 'zod';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { loadEnv } from '../config/env.js';
import { createLogger } from '../config/logger.js';
import { createAuthentication } from '../integrations/better-auth/better-auth.js';
import { newIdentitySchema } from '../modules/auth/auth.schema.js';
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
const input = adminEnvSchema.parse(process.env);

await connectDatabase(env.MONGODB_URI);

try {
  const { identityProvider } = await createAuthentication({
    config: env,
    client: mongoose.connection.getClient(),
    logger,
    emailSender: null,
  });
  const admin = await setUpAdmin(identityProvider, input, {
    promoteExisting: process.argv.includes('--promote-existing'),
  });
  logger.info({ userId: admin.id }, 'Administrator is ready');
} finally {
  await disconnectDatabase();
}
