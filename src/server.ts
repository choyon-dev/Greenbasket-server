import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { loadEnv } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createCloudinaryImageStorage } from './integrations/cloudinary/cloudinary-image-storage.js';
import { createFirebaseIdentityProvider } from './integrations/firebase/firebase-identity-provider.js';
import { createGeminiAssistantModel } from './integrations/gemini/gemini-assistant-model.js';
import { createSslcommerzGateway } from './integrations/sslcommerz/sslcommerz-gateway.js';
import { cleanUpPayments } from './modules/payments/expiry.service.js';
import { repeat } from './shared/jobs/repeat.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;
const PAYMENT_CLEAN_UP_PAUSE_MS = 60_000;

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);

const paymentGateway = env.sslcommerz ? createSslcommerzGateway(env.sslcommerz) : null;

const app = createApp({
  config: env,
  logger,
  identityProvider: createFirebaseIdentityProvider(env),
  imageStorage: env.cloudinary ? createCloudinaryImageStorage(env.cloudinary) : null,
  paymentGateway,
  assistantModel: env.gemini ? createGeminiAssistantModel(env.gemini) : null,
});

await connectDatabase(env.MONGODB_URI);

const stopPaymentCleanUp = paymentGateway
  ? repeat(async () => {
      try {
        await cleanUpPayments(paymentGateway, logger);
      } catch (error) {
        logger.error({ err: error }, 'Payment clean-up failed');
      }
    }, PAYMENT_CLEAN_UP_PAUSE_MS)
  : null;

const server = app.listen(env.PORT, (error) => {
  if (error) throw error;
  logger.info({ port: env.PORT }, 'Server started');
});

function shutDown(signal: NodeJS.Signals): void {
  logger.info({ signal }, 'Shutting down');
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();

  server.close(() => {
    void (async () => {
      await stopPaymentCleanUp?.();
      await disconnectDatabase();
      process.exit(0);
    })();
  });
}

process.once('SIGTERM', shutDown);
process.once('SIGINT', shutDown);
