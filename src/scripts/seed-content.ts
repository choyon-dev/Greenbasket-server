import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { loadEnv } from '../config/env.js';
import { createLogger } from '../config/logger.js';
import { UserModel } from '../modules/users/user.model.js';
import { seedDemoContent } from './demo-content/seed-demo-content.js';

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);

if (env.NODE_ENV === 'production' && !process.argv.includes('--allow-production')) {
  throw new Error('This adds demo content. Use --allow-production to run it in production.');
}

await connectDatabase(env.MONGODB_URI);

try {
  const owner = await UserModel.findOne({ staffType: 'owner' });
  if (!owner)
    throw new Error('Create the owner first with npm run seed:admin. Pages need an author.');
  logger.info(await seedDemoContent(owner._id), 'Demo content is ready');
} finally {
  await disconnectDatabase();
}
