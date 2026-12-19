import { Router, type Request } from 'express';
import { z } from 'zod';
import { INTEGRATION_NAMES } from '../../config/integration-schemas.js';
import { AppError } from '../../shared/errors/app-error.js';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { paginationFields } from '../../shared/validation/common-schemas.js';
import { getCurrentUser } from '../auth/authenticate.js';
import type { IdentityProvider } from '../auth/identity-provider.js';
import type { IntegrationService } from './integration.service.js';

const paramsSchema = z.object({ name: z.enum(INTEGRATION_NAMES) });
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
): Router {
  const router = Router();
  const limitChanges = createRateLimiter({ windowMinutes: 15, limit: 20 });

  async function confirmPassword(req: Request, password: string): Promise<void> {
    if (await identityProvider.verifyPassword(req.headers, password)) return;
    throw new AppError(403, 'WRONG_PASSWORD', 'Your password is not correct.', [
      { field: 'password', message: 'Your password is not correct.' },
    ]);
  }

  router.get('/', async (_req, res) => {
    sendData(res, await integrations.list());
  });

  router.get('/history', async (req, res) => {
    const query = historyQuerySchema.parse(req.query);
    sendPage(res, query, await integrations.listChanges(query));
  });

  router.post('/openrouter/models', limitChanges, async (req, res) => {
    const { apiKey } = modelsSchema.parse(req.body);
    sendData(res, await integrations.listAssistantModels(apiKey));
  });

  router.put('/:name', limitChanges, async (req, res) => {
    const { name } = paramsSchema.parse(req.params);
    const { password, ...request } = saveSchema.parse(req.body);
    await confirmPassword(req, password);
    sendData(res, await integrations.save(name, request, getCurrentUser(req)._id));
  });

  router.delete('/:name', limitChanges, async (req, res) => {
    const { name } = paramsSchema.parse(req.params);
    const { password, acceptsOpenPayments } = removeSchema.parse(req.body);
    await confirmPassword(req, password);
    sendData(res, await integrations.remove(name, acceptsOpenPayments, getCurrentUser(req)._id));
  });

  router.post('/:name/test', limitChanges, async (req, res) => {
    const { name } = paramsSchema.parse(req.params);
    await integrations.test(name);
    sendData(res, { isWorking: true });
  });

  return router;
}
