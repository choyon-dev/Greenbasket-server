import { Router } from 'express';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { getCurrentUser } from '../auth/authenticate.js';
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

export function createAdminProductsRouter(): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = adminProductQuerySchema.parse(req.query);
    const { items, totalItems } = await listProductsForAdmin(query);
    sendPage(res, query, { items: items.map(toAdminProduct), totalItems });
  });

  router.post('/', async (req, res) => {
    const input = createProductSchema.parse(req.body);
    const product = await createProduct(input, getCurrentUser(req)._id);
    sendData(res, toAdminProduct(product), 201);
  });

  router.get('/:id', async (req, res) => {
    sendData(res, toAdminProduct(await getProductForAdmin(parseIdParam(req))));
  });

  router.patch('/:id', async (req, res) => {
    const id = parseIdParam(req);
    const input = updateProductSchema.parse(req.body);
    sendData(res, toAdminProduct(await updateProduct(id, input)));
  });

  router.delete('/:id', async (req, res) => {
    await archiveProduct(parseIdParam(req));
    res.status(204).end();
  });

  return router;
}
