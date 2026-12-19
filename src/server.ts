import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { loadEnv } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createAuthentication } from './integrations/better-auth/better-auth.js';
import { createBrevoEmailSender } from './integrations/brevo/brevo-email-sender.js';
import { createCloudinaryImageStorage } from './integrations/cloudinary/cloudinary-image-storage.js';
import { createOpenRouterAssistantModel } from './integrations/openrouter/openrouter-assistant-model.js';
import { createStripeGateway } from './integrations/stripe/stripe-gateway.js';
import type { EmailSender } from './modules/email/email-sender.js';
import { createLogEmailSender } from './modules/email/log-email-sender.js';
import { cleanUpPayments } from './modules/payments/expiry.service.js';
import { getStoreName } from './modules/settings/settings.service.js';
import { repeat } from './shared/jobs/repeat.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;
const PAYMENT_CLEAN_UP_PAUSE_MS = 60_000;

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);

await connectDatabase(env.MONGODB_URI);

function createEmailSender(): EmailSender | null {
  if (env.brevo) return createBrevoEmailSender(env.brevo);
  return env.NODE_ENV === 'development' ? createLogEmailSender(logger) : null;
}

const { identityProvider, handler: authHandler } = await createAuthentication({
  config: env,
  client: mongoose.connection.getClient(),
  logger,
  emailSender: createEmailSender(),
  getStoreName,
});

const paymentGateway = env.stripe ? createStripeGateway(env.stripe, env.CLIENT_URL) : null;

const app = createApp({
  config: env,
  logger,
  identityProvider,
  authHandler,
  imageStorage: env.cloudinary ? createCloudinaryImageStorage(env.cloudinary) : null,
  paymentGateway,
  assistantModel: env.openrouter ? createOpenRouterAssistantModel(env.openrouter) : null,
});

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
