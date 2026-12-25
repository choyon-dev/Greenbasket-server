import { Router } from 'express';
import { z } from 'zod';
import { INTEGRATION_NAMES } from '../../config/integration-schemas.js';
import type { Logger } from '../../config/logger.js';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { paginationFields } from '../../shared/validation/common-schemas.js';
import { noteActivity } from '../activity/activity.service.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { confirmPassword } from '../auth/confirm-password.js';
import type { IdentityProvider } from '../auth/identity-provider.js';
import { MODEL_PROVIDERS } from './assistant-model-catalogue.js';
import type { IntegrationService } from './integration.service.js';

const paramsSchema = z.object({ name: z.enum(INTEGRATION_NAMES) });
const providerSchema = z.object({ provider: z.enum(MODEL_PROVIDERS) });
const historyQuerySchema = z.object(paginationFields);

const confirmationSchema = {
  /** Asked again, so that an unattended or stolen session cannot redirect the payments. */
  password: z.string().min(1, 'Enter your password.').max(128),
  acceptsOpenPayments: z.boolean().default(false),
};

const saveSchema = z.strictObject({
  values: z.record(z.string().max(60), z.string().trim().min(1).max(500).nullable()),
  ...confirmationSchema,
});
const modelsSchema = z.strictObject({ apiKey: z.string().trim().min(1).max(500).optional() });
const removeSchema = z.strictObject(confirmationSchema);

/** Mounted below the administrator path. */
export function createAdminIntegrationsRouter(
  integrations: IntegrationService,
  identityProvider: IdentityProvider,
  logger: Logger,
): Router {
  const router = Router();
  const limitChanges = createRateLimiter({ windowMinutes: 15, limit: 20 });

  router.get('/', async (_req, res) => {
    sendData(res, await integrations.list());
  });

  router.get('/history', async (req, res) => {
    const query = historyQuerySchema.parse(req.query);
    sendPage(res, query, await integrations.listChanges(query));
  });

  router.post('/:provider/models', limitChanges, async (req, res) => {
    const { provider } = providerSchema.parse(req.params);
    const { apiKey } = modelsSchema.parse(req.body);
    sendData(res, await integrations.listAssistantModels(provider, apiKey));
  });

  router.put('/:name', limitChanges, async (req, res) => {
    const { name } = paramsSchema.parse(req.params);
    const { password, ...request } = saveSchema.parse(req.body);
    await confirmPassword(identityProvider, req, password);
    const actorId = getCurrentUser(req)._id;
    const saved = await integrations.save(name, request, actorId);
    await noteActivity({ actorId, action: 'integration.saved', target: saved.title }, logger);
    sendData(res, saved);
  });

  router.delete('/:name', limitChanges, async (req, res) => {
    const { name } = paramsSchema.parse(req.params);
    const { password, acceptsOpenPayments } = removeSchema.parse(req.body);
    await confirmPassword(identityProvider, req, password);
    const actorId = getCurrentUser(req)._id;
    const removed = await integrations.remove(name, acceptsOpenPayments, actorId);
    await noteActivity({ actorId, action: 'integration.removed', target: removed.title }, logger);
    sendData(res, removed);
  });

  router.post('/:name/test', limitChanges, async (req, res) => {
    const { name } = paramsSchema.parse(req.params);
    await integrations.test(name);
    sendData(res, { isWorking: true });
  });

  return router;
}
