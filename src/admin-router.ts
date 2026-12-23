import { Router, type RequestHandler } from 'express';
import type { Logger } from './config/logger.js';
import { createAdminCategoriesRouter } from './modules/categories/category.routes.js';
import { createAdminContentRouter } from './modules/content/content-page.routes.js';
import { createAdminHomeContentRouter } from './modules/content/home.routes.js';
import { createAdminCouponsRouter } from './modules/coupons/coupon-admin.routes.js';
import { createAdminReviewsRouter } from './modules/reviews/review.routes.js';
import { createAdminCustomersRouter } from './modules/customers/customer-admin.routes.js';
import { createAdminDashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { createAdminActivityRouter } from './modules/activity/activity.routes.js';
import type { IdentityProvider } from './modules/auth/identity-provider.js';
import { createAdminIntegrationsRouter } from './modules/integrations/integration.routes.js';
import type { IntegrationService } from './modules/integrations/integration.service.js';
import type { Services } from './modules/integrations/services.js';
import { createAdminInventoryRouter } from './modules/inventory/inventory.routes.js';
import type { Notifier } from './modules/notifications/notifier.js';
import { createAdminOrdersRouter } from './modules/orders/order-admin.routes.js';
import { createAdminPaymentsRouter } from './modules/payments/payment-admin.routes.js';
import { createAdminProductsRouter } from './modules/products/product-admin.routes.js';
import { createAdminSettingsRouter } from './modules/settings/settings.routes.js';
import { createAdminAssistantRouter } from './modules/assistant/assistant-admin.routes.js';
import { createAdminStaffRouter } from './modules/staff/staff.routes.js';
import type { StaffInvitationService } from './modules/staff/staff-invitation.service.js';
import { checkAdminAccess } from './modules/staff/admin-access.js';
import { createUploadsRouter } from './modules/uploads/uploads.routes.js';
import { createAdminNewsletterRouter } from './modules/newsletter/newsletter.routes.js';

interface AdminRouterOptions {
  authenticate: RequestHandler;
  identityProvider: IdentityProvider;
  services: Services;
  integrations: IntegrationService;
  invitations: StaffInvitationService;
  notifier: Notifier;
  logger: Logger;
}

/** Every administrator route is mounted here, behind one check of identity and permission. */
export function createAdminRouter({
  authenticate,
  identityProvider,
  services,
  integrations,
  invitations,
  notifier,
  logger,
}: AdminRouterOptions): Router {
  const router = Router();

  router.use(authenticate, checkAdminAccess);
  router.use('/activity', createAdminActivityRouter());
  router.use('/categories', createAdminCategoriesRouter(logger));
  router.use('/coupons', createAdminCouponsRouter(logger));
  router.use('/customers', createAdminCustomersRouter(logger));
  router.use('/dashboard', createAdminDashboardRouter());
  router.use('/home-content', createAdminHomeContentRouter(logger));
  router.use(
    '/integrations',
    createAdminIntegrationsRouter(integrations, identityProvider, logger),
  );
  router.use('/newsletter', createAdminNewsletterRouter(logger));
  router.use('/orders', createAdminOrdersRouter(notifier, logger));
  router.use('/pages', createAdminContentRouter('page', logger));
  router.use('/payments', createAdminPaymentsRouter(services, logger));
  router.use('/posts', createAdminContentRouter('post', logger));
  router.use('/products', createAdminProductsRouter(logger), createAdminInventoryRouter());
  router.use('/reviews', createAdminReviewsRouter(logger));
  router.use('/settings', createAdminSettingsRouter(services, logger));
  router.use('/assistant', createAdminAssistantRouter(services, logger));
  router.use('/staff', createAdminStaffRouter(invitations, identityProvider));
  router.use('/uploads', createUploadsRouter(services));

  return router;
}
