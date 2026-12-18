import { Router, type RequestHandler } from 'express';
import { requireRole } from './modules/auth/authenticate.js';
import { createAdminCategoriesRouter } from './modules/categories/category.routes.js';
import { createAdminInventoryRouter } from './modules/inventory/inventory.routes.js';
import { createAdminProductsRouter } from './modules/products/product-admin.routes.js';
import { createAdminSettingsRouter } from './modules/settings/settings.routes.js';

/** Every administrator route is mounted here, behind one identity and role check. */
export function createAdminRouter(authenticate: RequestHandler): Router {
  const router = Router();

  router.use(authenticate, requireRole('admin'));
  router.use('/categories', createAdminCategoriesRouter());
  router.use('/products', createAdminProductsRouter(), createAdminInventoryRouter());
  router.use('/settings', createAdminSettingsRouter());

  return router;
}
