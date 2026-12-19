import { Router, type RequestHandler } from 'express';
import type { Logger } from './config/logger.js';
import { createAdminCategoriesRouter } from './modules/categories/category.routes.js';
import { createAdminCustomersRouter } from './modules/customers/customer-admin.routes.js';
import { createAdminDashboardRouter } from './modules/dashboard/dashboard.routes.js';
import type { IdentityProvider } from './modules/auth/identity-provider.js';
import { createAdminIntegrationsRouter } from './modules/integrations/integration.routes.js';
import type { IntegrationService } from './modules/integrations/integration.service.js';
import type { Services } from './modules/integrations/services.js';
import { createAdminInventoryRouter } from './modules/inventory/inventory.routes.js';
import { createAdminOrdersRouter } from './modules/orders/order-admin.routes.js';
import { createAdminPaymentsRouter } from './modules/payments/payment-admin.routes.js';
import { createAdminProductsRouter } from './modules/products/product-admin.routes.js';
import { createAdminSettingsRouter } from './modules/settings/settings.routes.js';
import { checkAdminAccess } from './modules/staff/admin-access.js';
import { createUploadsRouter } from './modules/uploads/uploads.routes.js';

interface AdminRouterOptions {
  authenticate: RequestHandler;
  identityProvider: IdentityProvider;
  services: Services;
  integrations: IntegrationService;
  logger: Logger;
}

/** Every administrator route is mounted here, behind one check of identity and permission. */
export function createAdminRouter({
  authenticate,
  identityProvider,
  services,
  integrations,
  logger,
}: AdminRouterOptions): Router {
  const router = Router();

  router.use(authenticate, checkAdminAccess);
  router.use('/categories', createAdminCategoriesRouter());
  router.use('/customers', createAdminCustomersRouter());
  router.use('/dashboard', createAdminDashboardRouter());
  router.use('/integrations', createAdminIntegrationsRouter(integrations, identityProvider));
  router.use('/orders', createAdminOrdersRouter());
  router.use('/payments', createAdminPaymentsRouter(services, logger));
  router.use('/products', createAdminProductsRouter(), createAdminInventoryRouter());
  router.use('/settings', createAdminSettingsRouter());
  router.use('/uploads', createUploadsRouter(services));

  return router;
}
