import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { createAdminRouter } from './admin-router.js';
import type { Env } from './config/env.js';
import type { Logger } from './config/logger.js';
import type { AssistantModel } from './modules/assistant/assistant-model.js';
import { createAssistantRouter } from './modules/assistant/assistant.routes.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createAuthenticate } from './modules/auth/authenticate.js';
import type { IdentityProvider } from './modules/auth/identity-provider.js';
import { createCartRouter } from './modules/cart/cart.routes.js';
import { createCategoriesRouter } from './modules/categories/category.routes.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { createOrdersRouter } from './modules/orders/order.routes.js';
import type { PaymentGateway } from './modules/payments/payment-gateway.js';
import { createSslcommerzRouter } from './modules/payments/sslcommerz.routes.js';
import { createCatalogueRouter } from './modules/products/catalogue.routes.js';
import { createSettingsRouter } from './modules/settings/settings.routes.js';
import type { ImageStorage } from './modules/uploads/image-storage.js';
import { createProfileRouter } from './modules/users/user.routes.js';
import { handleError, handleUnknownRoute } from './shared/middleware/error-handler.js';
import { createRateLimiter } from './shared/middleware/rate-limit.js';
import { createRequestLogger } from './shared/middleware/request-logger.js';

export interface AppDependencies {
  config: Pick<Env, 'CLIENT_URL' | 'TRUST_PROXY_HOPS'>;
  logger: Logger;
  identityProvider: IdentityProvider;
  /** Null when uploads are not configured. */
  imageStorage: ImageStorage | null;
  /** Null when only Cash on Delivery is offered. */
  paymentGateway: PaymentGateway | null;
  /** Null when the shopping assistant is not configured. */
  assistantModel: AssistantModel | null;
}

/** Builds the HTTP app without opening a port or a connection, so tests can create their own. */
export function createApp({
  config,
  logger,
  identityProvider,
  imageStorage,
  paymentGateway,
  assistantModel,
}: AppDependencies): Express {
  const app = express();
  const authenticate = createAuthenticate(identityProvider);
  const isOnlinePaymentEnabled = paymentGateway !== null;

  // Needed for correct client IPs, which the rate limiters depend on.
  app.set('trust proxy', config.TRUST_PROXY_HOPS);

  app.use(createRequestLogger(logger));
  app.use(helmet());
  app.use(cors({ origin: config.CLIENT_URL }));

  // Before the rate limiter, so uptime checks are never blocked.
  app.use('/api/health', createHealthRouter());

  app.use('/api', createRateLimiter({ windowMinutes: 15, limit: 600 }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/auth', createAuthRouter(identityProvider));
  app.use('/api/me', createProfileRouter(authenticate));
  app.use('/api/settings', createSettingsRouter(isOnlinePaymentEnabled));
  app.use('/api/categories', createCategoriesRouter());
  app.use('/api/products', createCatalogueRouter());
  app.use('/api/cart', createCartRouter(authenticate));
  app.use('/api/orders', createOrdersRouter({ authenticate, isOnlinePaymentEnabled }));
  app.use(
    '/api/payments/sslcommerz',
    createSslcommerzRouter({
      authenticate,
      gateway: paymentGateway,
      logger,
      clientUrl: config.CLIENT_URL,
    }),
  );
  app.use('/api/assistant', createAssistantRouter(assistantModel, logger));
  app.use('/api/admin', createAdminRouter({ authenticate, imageStorage }));

  app.use(handleUnknownRoute);
  app.use(handleError);

  return app;
}
