import { Router } from 'express';
import type { Logger } from '../../config/logger.js';
import { forbidden } from '../../shared/errors/app-error.js';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { noteActivity } from '../activity/activity.service.js';
import { asTaka, asText, asYesNo, describeChanges } from '../activity/describe-changes.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { hasPermission } from '../staff/permissions.js';
import {
  archiveProduct,
  createProduct,
  getProductForAdmin,
  listProductsForAdmin,
  updateProduct,
} from './product-admin.service.js';
import { toAdminProduct } from './product.mapper.js';
import {
  adminProductQuerySchema,
  createProductSchema,
  updateProductSchema,
} from './product.schema.js';

const LOGGED_FIELDS = {
  name: { label: 'Name', format: asText },
  slug: { label: 'Web address', format: asText },
  description: { label: 'Description' },
  categoryId: { label: 'Category' },
  images: { label: 'Images' },
  sku: { label: 'SKU', format: asText },
  unit: { label: 'Unit', format: asText },
  regularPrice: { label: 'Regular price', format: asTaka },
  sellingPrice: { label: 'Selling price', format: asTaka },
  lowStockThreshold: { label: 'Low stock from', format: asText },
  isPublished: { label: 'Published', format: asYesNo },
  isActive: { label: 'For sale', format: asYesNo },
  isArchived: { label: 'Archived', format: asYesNo },
};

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
        changes: describeChanges(before, product, LOGGED_FIELDS),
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
