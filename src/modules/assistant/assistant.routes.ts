import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { Logger } from '../../config/logger.js';
import { sendData } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { getCurrentUser, requireRole } from '../auth/authenticate.js';
import { requireService, type Services } from '../integrations/services.js';
import { answerAccountQuestion } from './account-assistant.service.js';
import { answerQuestion } from './assistant.service.js';
import { loadAssistantModel } from './assistant-model-choice.js';
import { getAssistantSettings } from './assistant-settings.service.js';
import { loadStoreContext } from './store-context.js';

const messageSchema = z.string().trim().min(2, 'Write a question.').max(500);

/** The browser keeps the conversation and sends its end, so nothing is stored on the server. */
const MAX_HISTORY = 6;
const historySchema = z
  .array(
    z.strictObject({
      from: z.enum(['customer', 'assistant']),
      text: z.string().trim().min(1).max(2000),
    }),
  )
  .max(MAX_HISTORY)
  .default([]);

export const chatSchema = z.strictObject({ message: messageSchema, history: historySchema });

const accountChatSchema = z.strictObject({
  message: messageSchema,
  history: historySchema,
  orderNumber: z.string().trim().min(1).max(40).nullable().default(null),
});

interface AssistantRouterOptions {
  services: Services;
  logger: Logger;
  authenticate: RequestHandler;
}

export function createAssistantRouter({
  services,
  logger,
  authenticate,
}: AssistantRouterOptions): Router {
  const router = Router();
  const getModel = async () => {
    const settings = await getAssistantSettings();
    const model = settings.isEnabled ? await loadAssistantModel(services, settings, logger) : null;
    return requireService(model, 'The assistant is not available.');
  };

  router.post('/chat', createRateLimiter({ windowMinutes: 10, limit: 15 }), async (req, res) => {
    const { message, history } = chatSchema.parse(req.body);
    const model = await getModel();
    const context = await loadStoreContext({ services, isCustomer: false });
    sendData(res, await answerQuestion(model, logger, { question: message, history, context }));
  });

  // Signed in first, so the limit counts per customer.
  router.post(
    '/account',
    authenticate,
    requireRole('customer'),
    createRateLimiter({ windowMinutes: 10, limit: 15 }),
    async (req, res) => {
      const question = accountChatSchema.parse(req.body);
      const customerId = getCurrentUser(req)._id;
      const model = await getModel();
      const context = await loadStoreContext({ services, isCustomer: true });
      sendData(res, await answerAccountQuestion(model, logger, customerId, question, context));
    },
  );

  return router;
}
