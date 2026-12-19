import { Router } from 'express';
import type { Logger } from '../../config/logger.js';
import { forbidden } from '../../shared/errors/app-error.js';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { noteActivity } from '../activity/activity.service.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { hasPermission } from '../staff/permissions.js';
import {
  archiveProduct,
  createProduct,
  getProductForAdmin,
  listProductsForAdmin,
  updateProduct,
} from './product-admin.service.js';
import { changeProducts, duplicateProduct } from './product-tools.service.js';
import { describeProductChanges } from './product-activity.js';
import { toAdminProduct } from './product.mapper.js';
import {
  adminProductQuerySchema,
  bulkProductSchema,
  createProductSchema,
  updateProductSchema,
} from './product.schema.js';

export function createAdminProductsRouter(logger: Logger): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = adminProductQuerySchema.parse(req.query);
    const { items, totalItems } = await listProductsForAdmin(query);
    sendPage(res, query, { items: items.map(toAdminProduct), totalItems });
  });

  router.post('/', async (req, res) => {
    const input = createProductSchema.parse(req.body);
    const user = getCurrentUser(req);
    if (input.stock > 0 && !hasPermission(user, 'stock.edit')) {
      throw forbidden('You may create products, but not change the stock.');
    }
    const product = await createProduct(input, user._id);
    await noteActivity(
      { actorId: user._id, action: 'product.created', target: product.name },
      logger,
    );
    sendData(res, toAdminProduct(product), 201);
  });

  router.post('/bulk', async (req, res) => {
    const input = bulkProductSchema.parse(req.body);
    const changedCount = await changeProducts(input, getCurrentUser(req)._id);
    sendData(res, { changedCount });
  });

  router.post('/:id/duplicate', async (req, res) => {
    const product = await duplicateProduct(parseIdParam(req));
    await noteActivity(
      { actorId: getCurrentUser(req)._id, action: 'product.created', target: product.name },
      logger,
    );
    sendData(res, toAdminProduct(product), 201);
  });

  router.get('/:id', async (req, res) => {
    sendData(res, toAdminProduct(await getProductForAdmin(parseIdParam(req))));
  });

  router.patch('/:id', async (req, res) => {
    const id = parseIdParam(req);
    const input = updateProductSchema.parse(req.body);
    const before = toAdminProduct(await getProductForAdmin(id));
    const product = toAdminProduct(await updateProduct(id, input));
    await noteActivity(
      {
        actorId: getCurrentUser(req)._id,
        action: 'product.updated',
        target: product.name,
        changes: describeProductChanges(before, product),
      },
      logger,
    );
    sendData(res, product);
  });

  router.delete('/:id', async (req, res) => {
    const { name } = await archiveProduct(parseIdParam(req));
    await noteActivity(
      { actorId: getCurrentUser(req)._id, action: 'product.archived', target: name },
      logger,
    );
    res.status(204).end();
  });

  return router;
}
