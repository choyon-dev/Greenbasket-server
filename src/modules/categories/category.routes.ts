import { Router } from 'express';
import type { Logger } from '../../config/logger.js';
import { sendData } from '../../shared/http/responses.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { noteActivity } from '../activity/activity.service.js';
import { asText, asYesNo, describeChanges } from '../activity/describe-changes.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { getCategoryPage } from './category-page.service.js';
import {
  arrangeCategoriesSchema,
  categoryPathSchema,
  createCategorySchema,
  updateCategorySchema,
} from './category.schema.js';
import {
  arrangeCategories,
  createCategory,
  deleteCategory,
  getVisibleCategories,
  loadCategoryTree,
  toAdminCategory,
  toPublicCategory,
  updateCategory,
  type CategoryTree,
} from './category.service.js';

const LOGGED_FIELDS = {
  name: { label: 'Name', format: asText },
  slug: { label: 'Web address', format: asText },
  description: { label: 'Description' },
  imageUrl: { label: 'Image' },
  colour: { label: 'Colour', format: asText },
  isActive: { label: 'Show in the shop', format: asYesNo },
  path: { label: 'Place in the tree', format: asText },
  headline: { label: 'Headline' },
  about: { label: 'About text' },
  pickIds: { label: 'Picks' },
  seoTitle: { label: 'Search title' },
  seoDescription: { label: 'Search description' },
};

const listForAdmin = async () => {
  const tree: CategoryTree = await loadCategoryTree();
  return tree.categories.map((category) => toAdminCategory(category, tree));
};

export function createCategoriesRouter(): Router {
  const router = Router();

  /** The visible tree, flat and in order: `parentId` says where each category hangs. */
  router.get('/', async (_req, res) => {
    const tree = await loadCategoryTree();
    sendData(
      res,
      getVisibleCategories(tree).map((category) => toPublicCategory(category, tree)),
    );
  });

  router.get('/by-path/*path', async (req, res) => {
    const { path } = categoryPathSchema.parse(req.params);
    sendData(res, await getCategoryPage(path));
  });

  return router;
}

export function createAdminCategoriesRouter(logger: Logger): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    sendData(res, await listForAdmin());
  });

  router.post('/', async (req, res) => {
    const input = createCategorySchema.parse(req.body);
    const category = await createCategory(input);
    await noteActivity(
      { actorId: getCurrentUser(req)._id, action: 'category.created', target: category.name },
      logger,
    );
    sendData(res, toAdminCategory(category, await loadCategoryTree()), 201);
  });

  router.put('/order', async (req, res) => {
    const { ids, parentId } = arrangeCategoriesSchema.parse(req.body);
    await arrangeCategories(ids, parentId);
    await noteActivity(
      { actorId: getCurrentUser(req)._id, action: 'category.arranged', target: 'All categories' },
      logger,
    );
    sendData(res, await listForAdmin());
  });

  router.patch('/:id', async (req, res) => {
    const id = parseIdParam(req);
    const input = updateCategorySchema.parse(req.body);
    const treeBefore = await loadCategoryTree();
    const { before, after } = await updateCategory(id, input);
    const treeAfter = await loadCategoryTree();
    await noteActivity(
      {
        actorId: getCurrentUser(req)._id,
        action: 'category.updated',
        target: after.name,
        changes: describeChanges(
          toAdminCategory(before, treeBefore),
          toAdminCategory(after, treeAfter),
          LOGGED_FIELDS,
        ),
      },
      logger,
    );
    sendData(res, toAdminCategory(after, treeAfter));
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
