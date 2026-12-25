import mongoose from 'mongoose';
import { z } from 'zod';
import { connectDatabase } from '../config/database.js';
import { loadEnv } from '../config/env.js';
import { createLogger } from '../config/logger.js';
import { createAuthentication } from '../integrations/better-auth/better-auth.js';
import { newIdentitySchema } from '../modules/auth/auth.schema.js';
import { getStoreName } from '../modules/settings/settings.service.js';
import { setUpAdmin } from '../modules/users/admin-setup.js';
import { findOrCreateUser } from '../modules/users/user.service.js';

/**
 * Creates the two accounts for the evaluation: an owner and a customer. Running it again gives
 * both accounts the passwords of the DEMO_ variables. With --check it only says which database
 * it would write to.
 */
const demoEnvSchema = z.object({
  DEMO_OWNER_EMAIL: z.string(),
  DEMO_OWNER_PASSWORD: z.string(),
  DEMO_CUSTOMER_EMAIL: z.string(),
  DEMO_CUSTOMER_PASSWORD: z.string(),
});

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);
await connectDatabase(env.MONGODB_URI);
const connection = mongoose.connection;
logger.info({ database: connection.name, host: connection.host }, 'Connected');
if (process.argv.includes('--check')) {
  const products = await connection.db?.collection('products').countDocuments();
  logger.info({ products: products ?? 0 }, 'Database checked');
  process.exit(0);
}

const demo = demoEnvSchema.parse(process.env);
const owner = newIdentitySchema.parse({
  name: 'Demo Owner',
  email: demo.DEMO_OWNER_EMAIL,
  password: demo.DEMO_OWNER_PASSWORD,
});
const customer = newIdentitySchema.parse({
  name: 'Demo Customer',
  email: demo.DEMO_CUSTOMER_EMAIL,
  password: demo.DEMO_CUSTOMER_PASSWORD,
});

const { identityProvider } = await createAuthentication({
  config: env,
  getGoogle: () => Promise.resolve(null),
  client: connection.getClient(),
  logger,
  getEmailSender: () => Promise.resolve(null),
  getStoreName,
});

const ownerUser = await setUpAdmin(identityProvider, owner, {
  promoteExisting: true,
  resetPassword: true,
});

let identity = await identityProvider.createIdentity(customer);
if (!identity) {
  identity = await identityProvider.findByEmail(customer.email);
  if (!identity) throw new Error('The authentication provider did not return the customer.');
  await identityProvider.setPassword(identity.id, customer.password);
  await identityProvider.endSessions(identity.id);
}
const customerUser = await findOrCreateUser(identity);
if (customerUser.role !== 'customer')
  throw new Error('The customer email belongs to a staff account.');
customerUser.status = 'active';
await customerUser.save();

logger.info({ owner: ownerUser.email, customer: customerUser.email }, 'Demo accounts are ready');

// Better Auth may still be checking its indexes in the background, so the process ends here.
process.exit(0);
