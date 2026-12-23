import type { RequestHandler } from 'express';
import { forbidden, notFound } from '../../shared/errors/app-error.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { hasPermission, type Permission } from './permissions.js';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * Every administrator route with the permission that it needs. A route that is missing here
 * answers "not found", so that a new route cannot be open by mistake. The first match counts.
 */
export const ADMIN_ACCESS: readonly (readonly [Method, path: string, Permission])[] = [
  ['GET', '/dashboard/summary', 'dashboard.view'],
  ['GET', '/dashboard/sales', 'dashboard.view'],

  ['GET', '/orders', 'orders.view'],
  ['GET', '/orders/counts', 'orders.view'],
  ['GET', '/orders/export', 'orders.export'],
  ['GET', '/orders/:id', 'orders.view'],
  ['POST', '/orders/:id/notes', 'orders.note'],
  ['PATCH', '/orders/:id/status', 'orders.advance'],
  ['POST', '/orders/:id/cancel', 'orders.cancel'],
  ['POST', '/orders/:id/collect-cash', 'orders.collectCash'],

  ['GET', '/payments', 'payments.view'],
  ['POST', '/payments/:id/refund', 'payments.refund'],

  ['GET', '/categories', 'catalogue.view'],
  ['POST', '/categories', 'catalogue.edit'],
  ['PUT', '/categories/order', 'catalogue.edit'],
  ['PATCH', '/categories/:id', 'catalogue.edit'],
  ['DELETE', '/categories/:id', 'catalogue.edit'],
  ['GET', '/products', 'catalogue.view'],
  ['POST', '/products', 'catalogue.edit'],
  ['POST', '/products/bulk', 'catalogue.edit'],
  ['POST', '/products/:id/duplicate', 'catalogue.edit'],
  ['GET', '/products/:id', 'catalogue.view'],
  ['PATCH', '/products/:id', 'catalogue.edit'],
  ['DELETE', '/products/:id', 'catalogue.edit'],
  ['GET', '/products/:id/stock-movements', 'catalogue.view'],
  ['POST', '/products/:id/stock', 'stock.edit'],
  ['GET', '/uploads/status', 'catalogue.edit'],
  ['POST', '/uploads/images', 'catalogue.edit'],

  ['GET', '/home-content', 'content.edit'],
  ['PATCH', '/home-content', 'content.edit'],
  ['GET', '/pages', 'content.edit'],
  ['POST', '/pages', 'content.edit'],
  ['PUT', '/pages/order', 'content.edit'],
  ['GET', '/pages/:id', 'content.edit'],
  ['PATCH', '/pages/:id', 'content.edit'],
  ['DELETE', '/pages/:id', 'content.edit'],
  ['GET', '/posts', 'content.edit'],
  ['POST', '/posts', 'content.edit'],
  ['GET', '/posts/:id', 'content.edit'],
  ['PATCH', '/posts/:id', 'content.edit'],
  ['DELETE', '/posts/:id', 'content.edit'],

  ['GET', '/reviews', 'reviews.moderate'],
  ['PATCH', '/reviews/:id', 'reviews.moderate'],

  ['GET', '/coupons', 'coupons.edit'],
  ['POST', '/coupons', 'coupons.edit'],
  ['PATCH', '/coupons/:id', 'coupons.edit'],
  ['DELETE', '/coupons/:id', 'coupons.edit'],

  ['GET', '/customers', 'customers.view'],
  ['GET', '/customers/:id', 'customers.view'],
  ['PATCH', '/customers/:id/status', 'customers.edit'],

  ['GET', '/newsletter', 'customers.view'],
  ['GET', '/newsletter/export', 'customers.view'],
  ['DELETE', '/newsletter/:id', 'customers.edit'],

  ['GET', '/settings', 'settings.edit'],
  ['PATCH', '/settings', 'settings.edit'],
  ['GET', '/assistant', 'settings.edit'],
  ['PATCH', '/assistant', 'settings.edit'],
  ['POST', '/assistant/try', 'settings.edit'],
  ['GET', '/assistant/questions', 'settings.edit'],
  ['DELETE', '/assistant/questions', 'settings.edit'],
  ['DELETE', '/assistant/questions/:id', 'settings.edit'],

  ['GET', '/integrations', 'integrations.edit'],
  ['GET', '/integrations/history', 'integrations.edit'],
  ['POST', '/integrations/openrouter/models', 'integrations.edit'],
  ['PUT', '/integrations/:name', 'integrations.edit'],
  ['DELETE', '/integrations/:name', 'integrations.edit'],
  ['POST', '/integrations/:name/test', 'integrations.edit'],

  ['GET', '/staff', 'staff.manage'],
  ['PATCH', '/staff/:id', 'staff.manage'],
  ['GET', '/staff/invitations', 'staff.manage'],
  ['POST', '/staff/invitations', 'staff.manage'],
  ['POST', '/staff/invitations/:id/resend', 'staff.manage'],
  ['DELETE', '/staff/invitations/:id', 'staff.manage'],

  ['GET', '/activity', 'activity.view'],
];

const RULES = ADMIN_ACCESS.map(([method, path, permission]) => ({
  method,
  pattern: new RegExp(`^${path.replace(/:\w+/g, '[^/]+')}$`),
  permission,
}));

/** Use after `authenticate`, on the router that holds all administrator routes. */
export const checkAdminAccess: RequestHandler = (req, _res, next) => {
  // Customers get the same answer everywhere, so that they learn nothing about the routes.
  const user = getCurrentUser(req);
  if (user.role !== 'admin') throw forbidden();

  // Express answers HEAD requests with the GET route.
  const method = req.method === 'HEAD' ? 'GET' : req.method;
  const rule = RULES.find((item) => item.method === method && item.pattern.test(req.path));
  if (!rule) throw notFound('This API route does not exist.');
  if (!hasPermission(user, rule.permission)) {
    throw forbidden('Your account does not have access to this. Ask the owner of the store.');
  }
  next();
};
