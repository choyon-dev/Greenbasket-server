import { Router } from 'express';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { getProductWithRelated, listProducts } from './catalogue.service.js';
import { toPublicProduct } from './product.mapper.js';
import { productParamsSchema, productQuerySchema } from './product.schema.js';

export function createCatalogueRouter(): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = productQuerySchema.parse(req.query);
    const { items, totalItems } = await listProducts(query);
    sendPage(res, query, { items: items.map(toPublicProduct), totalItems });
  });

  router.get('/:slugOrId', async (req, res) => {
    const { slugOrId } = productParamsSchema.parse(req.params);
    const { product, related } = await getProductWithRelated(slugOrId);
    sendData(res, { product: toPublicProduct(product), related: related.map(toPublicProduct) });
  });

  return router;
}
