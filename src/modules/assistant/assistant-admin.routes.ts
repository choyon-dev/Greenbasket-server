import { Router } from 'express';
import { z } from 'zod';
import type { Logger } from '../../config/logger.js';
import { notFound } from '../../shared/errors/app-error.js';
import { sendData } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { noteActivity } from '../activity/activity.service.js';
import { asText, asYesNo, describeChanges } from '../activity/describe-changes.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { requireService, type Services } from '../integrations/services.js';
import { AskedQuestionModel } from './asked-question.model.js';
import { listAskedQuestions, toAskedQuestion } from './asked-question.service.js';
import { answerQuestion } from './assistant.service.js';
import { describeConnections, loadAssistantModel } from './assistant-model-choice.js';
import { chatSchema } from './assistant.routes.js';
import {
  assistantSettingsInputSchema,
  updateAssistantSettingsSchema,
} from './assistant-settings.schema.js';
import {
  getAssistantSettings,
  toAdminAssistantSettings,
  updateAssistantSettings,
} from './assistant-settings.service.js';
import { loadStoreContext } from './store-context.js';

const LOGGED_FIELDS = {
  isEnabled: { label: 'Assistant on', format: asYesNo },
  name: { label: 'Name', format: asText },
  greeting: { label: 'Greeting' },
  notes: { label: 'Notes for the assistant' },
  faqs: { label: 'Questions and answers' },
  tone: { label: 'Tone', format: asText },
  language: { label: 'Language', format: asText },
};

const trySchema = chatSchema.extend({ settings: assistantSettingsInputSchema });

/** The owner's settings of the shopping assistant, a try before saving, and what customers missed. */
export function createAdminAssistantRouter(services: Services, logger: Logger): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const [settings, models] = await Promise.all([
      getAssistantSettings(),
      services.getAssistantModels(),
    ]);
    sendData(res, { ...toAdminAssistantSettings(settings), ...describeConnections(models) });
  });

  router.patch('/', async (req, res) => {
    const input = updateAssistantSettingsSchema.parse(req.body);
    const before = toAdminAssistantSettings(await getAssistantSettings());
    const after = toAdminAssistantSettings(await updateAssistantSettings(input));
    await noteActivity(
      {
        actorId: getCurrentUser(req)._id,
        action: 'assistant.updated',
        target: 'Shopping assistant',
        changes: describeChanges(before, after, LOGGED_FIELDS),
      },
      logger,
    );
    sendData(res, { ...after, ...describeConnections(await services.getAssistantModels()) });
  });

  // Each try is a paid request to the model.
  router.post('/try', createRateLimiter({ windowMinutes: 10, limit: 20 }), async (req, res) => {
    const { message, history, settings } = trySchema.parse(req.body);
    // The try uses the provider of the form, so the owner can compare before saving.
    const model = requireService(
      await loadAssistantModel(services, settings, logger),
      'Connect Claude or OpenRouter under Integrations first.',
    );
    const context = await loadStoreContext({ services, isCustomer: false, draft: settings });
    sendData(
      res,
      await answerQuestion(model, logger, {
        question: message,
        history,
        context,
        isRecorded: false,
      }),
    );
  });

  router.get('/questions', async (_req, res) => {
    sendData(res, (await listAskedQuestions()).map(toAskedQuestion));
  });

  router.delete('/questions', async (_req, res) => {
    await AskedQuestionModel.deleteMany({});
    res.status(204).end();
  });

  router.delete('/questions/:id', async (req, res) => {
    const { id } = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }).parse(req.params);
    const deleted = await AskedQuestionModel.findByIdAndDelete(id);
    if (!deleted) throw notFound('This topic is not in the list.');
    res.status(204).end();
  });

  return router;
}
