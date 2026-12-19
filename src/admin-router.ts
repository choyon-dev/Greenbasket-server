import { Router, type RequestHandler } from 'express';
import type { Logger } from './config/logger.js';
import { requireRole } from './modules/auth/authenticate.js';
import { createAdminCategoriesRouter } from './modules/categories/category.routes.js';
import { createAdminCustomersRouter } from './modules/customers/customer-admin.routes.js';
import { createAdminDashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { createAdminInventoryRouter } from './modules/inventory/inventory.routes.js';
import { createAdminOrdersRouter } from './modules/orders/order-admin.routes.js';
import type { PaymentGateway } from './modules/payments/payment-gateway.js';
import { createAdminPaymentsRouter } from './modules/payments/payment-admin.routes.js';
import { createAdminProductsRouter } from './modules/products/product-admin.routes.js';
import { createAdminSettingsRouter } from './modules/settings/settings.routes.js';
import type { ImageStorage } from './modules/uploads/image-storage.js';
import { createUploadsRouter } from './modules/uploads/uploads.routes.js';

interface AdminRouterOptions {
  authenticate: RequestHandler;
  imageStorage: ImageStorage | null;
  paymentGateway: PaymentGateway | null;
  logger: Logger;
}

/** Every administrator route is mounted here, behind one identity and role check. */
export function createAdminRouter({
  authenticate,
  imageStorage,
  paymentGateway,
  logger,
}: AdminRouterOptions): Router {
  const router = Router();

  router.use(authenticate, requireRole('admin'));
  router.use('/categories', createAdminCategoriesRouter());
  router.use('/customers', createAdminCustomersRouter());
  router.use('/dashboard', createAdminDashboardRouter());
  router.use('/orders', createAdminOrdersRouter());
  router.use('/payments', createAdminPaymentsRouter(paymentGateway, logger));
  router.use('/products', createAdminProductsRouter(), createAdminInventoryRouter());
  router.use('/settings', createAdminSettingsRouter());
  router.use('/uploads', createUploadsRouter(imageStorage));

  return router;
}
