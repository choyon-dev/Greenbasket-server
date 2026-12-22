import cors from 'cors';
import express, { type Express, type RequestHandler } from 'express';
import helmet from 'helmet';
import { createAdminRouter } from './admin-router.js';
import type { Env } from './config/env.js';
import type { Logger } from './config/logger.js';
import { createAssistantRouter } from './modules/assistant/assistant.routes.js';
import { createAuthenticate } from './modules/auth/authenticate.js';
import type { IdentityProvider } from './modules/auth/identity-provider.js';
import { createCartRouter } from './modules/cart/cart.routes.js';
import { createCategoriesRouter } from './modules/categories/category.routes.js';
import { createPagesRouter, createPostsRouter } from './modules/content/content-page.routes.js';
import { createHomeRouter } from './modules/content/home.routes.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import type { IntegrationService } from './modules/integrations/integration.service.js';
import type { Services } from './modules/integrations/services.js';
import { Notifier } from './modules/notifications/notifier.js';
import { createOrdersRouter } from './modules/orders/order.routes.js';
import { createPaymentsRouter, createPaymentWebhook } from './modules/payments/payment.routes.js';
import { createCatalogueRouter } from './modules/products/catalogue.routes.js';
import { createReviewsRouter } from './modules/reviews/review.routes.js';
import { createWishlistRouter } from './modules/wishlist/wishlist.routes.js';
import { sendWebManifest } from './modules/settings/web-manifest.js';
import { createNewsletterRouter } from './modules/newsletter/newsletter.routes.js';
import { createSettingsRouter } from './modules/settings/settings.routes.js';
import { StaffInvitationService } from './modules/staff/staff-invitation.service.js';
import { createStaffInvitationsRouter } from './modules/staff/staff.routes.js';
import { createProfileRouter } from './modules/users/user.routes.js';
import { createOriginCheck } from './shared/middleware/check-origin.js';
import { handleError, handleUnknownRoute } from './shared/middleware/error-handler.js';
import { createRateLimiter } from './shared/middleware/rate-limit.js';
import { createRequestLogger } from './shared/middleware/request-logger.js';

/** Routes on which somebody could try out passwords or send many emails. */
const CREDENTIAL_ROUTES = [
  '/api/auth/sign-in/email',
  '/api/auth/sign-up/email',
  '/api/auth/request-password-reset',
  '/api/auth/reset-password',
  '/api/auth/change-password',
  '/api/auth/change-email',
  '/api/auth/send-verification-email',
  '/api/auth/verify-password',
];

export interface AppDependencies {
  config: Pick<Env, 'CLIENT_URL' | 'TRUST_PROXY_HOPS'>;
  logger: Logger;
  identityProvider: IdentityProvider;
  /** Answers every request below /api/auth. */
  authHandler: RequestHandler;
  services: Services;
  integrations: IntegrationService;
}

/** Builds the HTTP app without opening a port or a connection, so tests can create their own. */
export function createApp({
  config,
  logger,
  identityProvider,
  authHandler,
  services,
  integrations,
}: AppDependencies): Express {
  const app = express();
  const authenticate = createAuthenticate(identityProvider);
  const invitations = new StaffInvitationService({
    identityProvider,
    services,
    logger,
    clientUrl: config.CLIENT_URL,
  });

  const notifier = new Notifier({ services, logger, clientUrl: config.CLIENT_URL });

  // Needed for correct client IPs, which the rate limiters depend on.
  app.set('trust proxy', config.TRUST_PROXY_HOPS);

  app.use(createRequestLogger(logger));
  app.use(helmet());
  app.use(cors({ origin: config.CLIENT_URL, credentials: true }));

  // Before the rate limiter, so uptime checks are never blocked.
  app.use('/api/health', createHealthRouter());

  app.use('/api', createRateLimiter({ windowMinutes: 15, limit: 600 }));

  // Better Auth reads the request body itself, so it comes before the JSON parser.
  app.post(CREDENTIAL_ROUTES, createRateLimiter({ windowMinutes: 15, limit: 20 }));
  app.all('/api/auth/{*path}', authHandler);

  // The signature of a notification covers the unchanged body.
  app.post('/api/payments/webhook', createPaymentWebhook(services, notifier, logger));

  app.use(express.json({ limit: '100kb' }));

  app.use(createOriginCheck(config.CLIENT_URL));
  app.use('/api/me', createProfileRouter(authenticate, services));
  app.use(
    '/api/settings',
    createSettingsRouter({
      services,
      isGoogleSignInEnabled: () => integrations.isConnected('google'),
    }),
  );
  app.use('/api/home', createHomeRouter());
  app.use('/api/pages', createPagesRouter());
  app.use('/api/posts', createPostsRouter());
  app.use('/api/categories', createCategoriesRouter());
  app.use('/api/products', createCatalogueRouter());
  app.use('/api/reviews', createReviewsRouter(authenticate));
  app.use('/api/wishlist', createWishlistRouter(authenticate));
  app.get('/api/manifest.webmanifest', sendWebManifest);
  app.use('/api/newsletter', createNewsletterRouter(services, config.CLIENT_URL));
  app.use('/api/cart', createCartRouter(authenticate));
  app.use('/api/orders', createOrdersRouter({ authenticate, services, notifier }));
  app.use('/api/payments', createPaymentsRouter({ authenticate, services, notifier, logger }));
  app.use('/api/staff-invitations', createStaffInvitationsRouter(invitations));
  app.use('/api/assistant', createAssistantRouter({ services, logger, authenticate }));
  app.use(
    '/api/admin',
    createAdminRouter({
      authenticate,
      identityProvider,
      services,
      integrations,
      invitations,
      notifier,
      logger,
    }),
  );

  app.use(handleUnknownRoute);
  app.use(handleError);

  return app;
}
