import { Router } from 'express';
import type { Logger } from '../../config/logger.js';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { idListSchema, parseIdParam } from '../../shared/validation/common-schemas.js';
import { noteActivity } from '../activity/activity.service.js';
import { asText, asYesNo, describeChanges } from '../activity/describe-changes.js';
import { getCurrentUser } from '../auth/authenticate.js';
import type { ContentKind } from './content-page.model.js';
import {
  adminContentQuerySchema,
  contentSlugParamsSchema,
  parseContentChanges,
  parseNewContent,
  postQuerySchema,
} from './content-page.schema.js';
import {
  arrangePages,
  createContent,
  deleteContent,
  describePublicPost,
  getContentForAdmin,
  getPublicContent,
  listContentForAdmin,
  listPublicPages,
  listPublicPosts,
  toAdminContent,
  toPublicPage,
  toPublicPageLink,
  toPublicPostSummary,
  updateContent,
} from './content-page.service.js';

const LOGGED_FIELDS = {
  title: { label: 'Title', format: asText },
  slug: { label: 'Web address', format: asText },
  body: { label: 'Text' },
  isPublished: { label: 'Published', format: asYesNo },
  showInFooter: { label: 'Link in the footer', format: asYesNo },
  excerpt: { label: 'Summary' },
  coverImageUrl: { label: 'Image' },
  publishedAt: { label: 'Date' },
};

export function createPagesRouter(): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    sendData(res, (await listPublicPages()).map(toPublicPageLink));
  });

  router.get('/:slug', async (req, res) => {
    const { slug } = contentSlugParamsSchema.parse(req.params);
    sendData(res, toPublicPage(await getPublicContent('page', slug)));
  });

  return router;
}

export function createPostsRouter(): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = postQuerySchema.parse(req.query);
    const { items, totalItems } = await listPublicPosts(query);
    sendPage(res, query, { items: items.map(toPublicPostSummary), totalItems });
  });

  router.get('/:slug', async (req, res) => {
    const { slug } = contentSlugParamsSchema.parse(req.params);
    sendData(res, await describePublicPost(await getPublicContent('post', slug)));
  });

  return router;
}

/** Pages and posts are edited in the same way, so one router serves either of them. */
export function createAdminContentRouter(kind: ContentKind, logger: Logger): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = adminContentQuerySchema.parse(req.query);
    const { items, totalItems } = await listContentForAdmin(kind, query);
    sendPage(res, query, { items: items.map(toAdminContent), totalItems });
  });

  router.post('/', async (req, res) => {
    const input = parseNewContent(kind, req.body);
    const actorId = getCurrentUser(req)._id;
    const content = await createContent(kind, input, actorId);
    await noteActivity({ actorId, action: `${kind}.created`, target: content.title }, logger);
    sendData(res, toAdminContent(content), 201);
  });

  if (kind === 'page') {
    router.put('/order', async (req, res) => {
      const { ids } = idListSchema.parse(req.body);
      await arrangePages(ids);
      await noteActivity(
        { actorId: getCurrentUser(req)._id, action: 'page.arranged', target: 'All pages' },
        logger,
      );
      res.status(204).end();
    });
  }

  router.get('/:id', async (req, res) => {
    sendData(res, toAdminContent(await getContentForAdmin(kind, parseIdParam(req))));
  });

  router.patch('/:id', async (req, res) => {
    const id = parseIdParam(req);
    const input = parseContentChanges(kind, req.body);
    const before = toAdminContent(await getContentForAdmin(kind, id));
    const after = toAdminContent(await updateContent(kind, id, input));
    await noteActivity(
      {
        actorId: getCurrentUser(req)._id,
        action: `${kind}.updated`,
        target: after.title,
        changes: describeChanges(before, after, LOGGED_FIELDS),
      },
      logger,
    );
    sendData(res, after);
  });

  router.delete('/:id', async (req, res) => {
    const { title } = await deleteContent(kind, parseIdParam(req));
    await noteActivity(
      { actorId: getCurrentUser(req)._id, action: `${kind}.deleted`, target: title },
      logger,
    );
    res.status(204).end();
  });

  return router;
}
