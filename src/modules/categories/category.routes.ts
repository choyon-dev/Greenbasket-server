import { Router } from 'express';
import { sendData } from '../../shared/http/responses.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { createCategorySchema, updateCategorySchema } from './category.schema.js';
import {
  createCategory,
  deleteCategory,
  listActiveCategories,
  listAllCategories,
  toAdminCategory,
  toPublicCategory,
  updateCategory,
} from './category.service.js';

export function createCategoriesRouter(): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const categories = await listActiveCategories();
    sendData(res, categories.map(toPublicCategory));
  });

  return router;
}

export function createAdminCategoriesRouter(): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const categories = await listAllCategories();
    sendData(res, categories.map(toAdminCategory));
  });

  router.post('/', async (req, res) => {
    const input = createCategorySchema.parse(req.body);
    sendData(res, toAdminCategory(await createCategory(input)), 201);
  });

  router.patch('/:id', async (req, res) => {
    const id = parseIdParam(req);
    const input = updateCategorySchema.parse(req.body);
    sendData(res, toAdminCategory(await updateCategory(id, input)));
  });

  router.delete('/:id', async (req, res) => {
    await deleteCategory(parseIdParam(req));
    res.status(204).end();
  });

  return router;
}
