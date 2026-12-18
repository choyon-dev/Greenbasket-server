import { Router } from 'express';
import { isDatabaseConnected } from '../../config/database.js';
import { AppError } from '../../shared/errors/app-error.js';
import { sendData } from '../../shared/http/responses.js';

export function createHealthRouter(): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    if (!isDatabaseConnected()) {
      throw new AppError(503, 'DATABASE_UNAVAILABLE', 'The service is starting. Please retry.');
    }
    sendData(res, { status: 'ok' });
  });

  return router;
}
