import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { loadEnv } from '../config/env.js';
import { createLogger } from '../config/logger.js';
import { seedDemoCatalogue } from './demo-catalogue/seed-demo-catalogue.js';

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);

if (env.NODE_ENV === 'production' && !process.argv.includes('--allow-production')) {
  throw new Error('This adds demo products. Use --allow-production to run it in production.');
}

await connectDatabase(env.MONGODB_URI);

try {
  logger.info(await seedDemoCatalogue(), 'Demo catalogue is ready');
} finally {
  await disconnectDatabase();
}
