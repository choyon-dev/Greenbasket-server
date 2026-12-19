import { Router } from 'express';
import { sendData } from '../../shared/http/responses.js';
import { salesQuerySchema } from './dashboard.schema.js';
import { getAdminSummary, getSales } from './dashboard.service.js';

export function createAdminDashboardRouter(): Router {
  const router = Router();

  router.get('/summary', async (_req, res) => {
    sendData(res, await getAdminSummary());
  });

  router.get('/sales', async (req, res) => {
    sendData(res, await getSales(salesQuerySchema.parse(req.query)));
  });

  return router;
}
