import { Router } from 'express';
import { z } from 'zod';
import type { Logger } from '../../config/logger.js';
import { AppError } from '../../shared/errors/app-error.js';
import { sendData } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import type { AssistantModel } from './assistant-model.js';
import { answerQuestion } from './assistant.service.js';

const chatSchema = z.strictObject({
  message: z.string().trim().min(2, 'Write a question.').max(500),
});

export function createAssistantRouter(model: AssistantModel | null, logger: Logger): Router {
  const router = Router();

  router.post('/chat', createRateLimiter({ windowMinutes: 10, limit: 15 }), async (req, res) => {
    const { message } = chatSchema.parse(req.body);
    if (!model) throw new AppError(503, 'FEATURE_UNAVAILABLE', 'The assistant is not available.');
    sendData(res, await answerQuestion(model, logger, message));
  });

  return router;
}
