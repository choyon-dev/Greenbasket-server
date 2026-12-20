import { Router } from 'express';
import type { Logger } from '../../config/logger.js';
import { sendData } from '../../shared/http/responses.js';
import { idListSchema, parseIdParam } from '../../shared/validation/common-schemas.js';
import { noteActivity } from '../activity/activity.service.js';
import { asText, asYesNo, describeChanges } from '../activity/describe-changes.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { createCategorySchema, updateCategorySchema } from './category.schema.js';
import {
  arrangeCategories,
  createCategory,
  deleteCategory,
  listActiveCategories,
  listAllCategories,
  toAdminCategory,
  toPublicCategory,
  updateCategory,
} from './category.service.js';

const LOGGED_FIELDS = {
  name: { label: 'Name', format: asText },
  slug: { label: 'Web address', format: asText },
  description: { label: 'Description' },
  imageUrl: { label: 'Image' },
  colour: { label: 'Colour', format: asText },
  isActive: { label: 'Show in the shop', format: asYesNo },
};

export function createCategoriesRouter(): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const categories = await listActiveCategories();
    sendData(res, categories.map(toPublicCategory));
  });

  return router;
}

export function createAdminCategoriesRouter(logger: Logger): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const categories = await listAllCategories();
    sendData(res, categories.map(toAdminCategory));
  });

  router.post('/', async (req, res) => {
    const input = createCategorySchema.parse(req.body);
    const category = await createCategory(input);
    await noteActivity(
      { actorId: getCurrentUser(req)._id, action: 'category.created', target: category.name },
      logger,
    );
    sendData(res, toAdminCategory(category), 201);
  });

  router.put('/order', async (req, res) => {
    const { ids } = idListSchema.parse(req.body);
    await arrangeCategories(ids);
    await noteActivity(
      { actorId: getCurrentUser(req)._id, action: 'category.arranged', target: 'All categories' },
      logger,
    );
    sendData(res, (await listAllCategories()).map(toAdminCategory));
  });

  router.patch('/:id', async (req, res) => {
    const id = parseIdParam(req);
    const input = updateCategorySchema.parse(req.body);
    const { before, after } = await updateCategory(id, input);
    await noteActivity(
      {
        actorId: getCurrentUser(req)._id,
        action: 'category.updated',
        target: after.name,
        changes: describeChanges(toAdminCategory(before), toAdminCategory(after), LOGGED_FIELDS),
      },
      logger,
    );
    sendData(res, toAdminCategory(after));
  });

  router.delete('/:id', async (req, res) => {
    const { name } = await deleteCategory(parseIdParam(req));
    await noteActivity(
      { actorId: getCurrentUser(req)._id, action: 'category.deleted', target: name },
      logger,
    );
    res.status(204).end();
  });

  return router;
}
