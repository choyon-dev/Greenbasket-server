import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { loadEnv } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createAuthentication } from './integrations/better-auth/better-auth.js';
import { createIntegrationChecks } from './integrations/integration-checks.js';
import { createLiveServices } from './integrations/live-services.js';
import { createLogEmailSender } from './modules/email/log-email-sender.js';
import { listClaudeModels } from './integrations/anthropic/claude-models.js';
import { listOpenRouterModels } from './integrations/openrouter/openrouter-models.js';
import { IntegrationStore } from './modules/integrations/integration-store.js';
import { IntegrationService } from './modules/integrations/integration.service.js';
import { Notifier } from './modules/notifications/notifier.js';
import { cleanUpPayments } from './modules/payments/expiry.service.js';
import { getStoreName } from './modules/settings/settings.service.js';
import { ensureOwnerExists } from './modules/staff/first-owner.js';
import { repeat } from './shared/jobs/repeat.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;
const PAYMENT_CLEAN_UP_PAUSE_MS = 60_000;

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);

await connectDatabase(env.MONGODB_URI);
await ensureOwnerExists();

const store = new IntegrationStore({ env, logger });
const services = createLiveServices({
  store,
  clientUrl: env.CLIENT_URL,
  fallbackEmailSender: env.NODE_ENV === 'development' ? createLogEmailSender(logger) : null,
});
const integrations = new IntegrationService({
  store,
  checks: createIntegrationChecks(),
  listModels: (apiKey, provider) =>
    provider === 'anthropic' ? listClaudeModels(apiKey) : listOpenRouterModels(apiKey),
  logger,
  clientUrl: env.CLIENT_URL,
});

const { identityProvider, handler: authHandler } = await createAuthentication({
  config: env,
  getGoogle: () => store.getConfig('google'),
  client: mongoose.connection.getClient(),
  logger,
  getEmailSender: () => services.getEmailSender(),
  getStoreName,
});

const app = createApp({
  config: env,
  logger,
  identityProvider,
  authHandler,
  services,
  integrations,
});

const notifier = new Notifier({ services, logger, clientUrl: env.CLIENT_URL });
const stopPaymentCleanUp = repeat(async () => {
  try {
    const paymentGateway = await services.getPaymentGateway();
    if (!paymentGateway) return;
    for (const orderId of await cleanUpPayments(paymentGateway, logger)) {
      notifier.orderChanged(orderId);
    }
  } catch (error) {
    logger.error({ err: error }, 'Payment clean-up failed');
  }
}, PAYMENT_CLEAN_UP_PAUSE_MS);

const server = app.listen(env.PORT, (error) => {
  if (error) throw error;
  logger.info({ port: env.PORT, canSaveKeys: store.canSave }, 'Server started');
});

function shutDown(signal: NodeJS.Signals): void {
  logger.info({ signal }, 'Shutting down');
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();

  server.close(() => {
    void (async () => {
      await stopPaymentCleanUp();
      await disconnectDatabase();
      process.exit(0);
    })();
  });
}

process.once('SIGTERM', shutDown);
process.once('SIGINT', shutDown);
