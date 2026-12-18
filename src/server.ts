import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { loadEnv } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createCloudinaryImageStorage } from './integrations/cloudinary/cloudinary-image-storage.js';
import { createFirebaseIdentityProvider } from './integrations/firebase/firebase-identity-provider.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);

const app = createApp({
  config: env,
  logger,
  identityProvider: createFirebaseIdentityProvider(env),
  imageStorage: env.cloudinary ? createCloudinaryImageStorage(env.cloudinary) : null,
});

await connectDatabase(env.MONGODB_URI);

const server = app.listen(env.PORT, (error) => {
  if (error) throw error;
  logger.info({ port: env.PORT }, 'Server started');
});

function shutDown(signal: NodeJS.Signals): void {
  logger.info({ signal }, 'Shutting down');
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();

  server.close(() => {
    void disconnectDatabase().finally(() => process.exit(0));
  });
}

process.once('SIGTERM', shutDown);
process.once('SIGINT', shutDown);
