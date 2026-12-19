import { Router } from 'express';
import { sendData } from '../../shared/http/responses.js';
import { updateSettingsSchema } from './settings.schema.js';
import {
  getSettings,
  toAdminSettings,
  toPublicSettings,
  updateSettings,
} from './settings.service.js';

export function createSettingsRouter(isOnlinePaymentEnabled: boolean): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    sendData(res, { ...toPublicSettings(await getSettings()), isOnlinePaymentEnabled });
  });

  return router;
}

export function createAdminSettingsRouter(): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    sendData(res, toAdminSettings(await getSettings()));
  });

  router.patch('/', async (req, res) => {
    const input = updateSettingsSchema.parse(req.body);
    sendData(res, toAdminSettings(await updateSettings(input)));
  });

  return router;
}
