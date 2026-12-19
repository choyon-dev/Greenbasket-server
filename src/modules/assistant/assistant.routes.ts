import { Router } from 'express';
import { z } from 'zod';
import type { Logger } from '../../config/logger.js';
import { sendData } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { requireService, type Services } from '../integrations/services.js';
import { answerQuestion } from './assistant.service.js';

const chatSchema = z.strictObject({
  message: z.string().trim().min(2, 'Write a question.').max(500),
});

export function createAssistantRouter(services: Services, logger: Logger): Router {
  const router = Router();

  router.post('/chat', createRateLimiter({ windowMinutes: 10, limit: 15 }), async (req, res) => {
    const { message } = chatSchema.parse(req.body);
    const model = requireService(
      await services.getAssistantModel(),
      'The assistant is not available.',
    );
    sendData(res, await answerQuestion(model, logger, message));
  });

  return router;
}
