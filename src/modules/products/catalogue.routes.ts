import { Router } from 'express';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { publicReviewQuerySchema } from '../reviews/review.schema.js';
import { listPublicReviews } from '../reviews/review.service.js';
import { getProductWithRelated, getVisibleProduct, listProducts } from './catalogue.service.js';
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

  router.get('/:slugOrId/reviews', async (req, res) => {
    const { slugOrId } = productParamsSchema.parse(req.params);
    const query = publicReviewQuerySchema.parse(req.query);
    const product = await getVisibleProduct(slugOrId);
    sendPage(res, query, await listPublicReviews(product._id, query));
  });

  return router;
}
