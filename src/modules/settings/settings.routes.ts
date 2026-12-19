import { Router } from 'express';
import { sendData } from '../../shared/http/responses.js';
import { updateSettingsSchema } from './settings.schema.js';
import {
  getSettings,
  toAdminSettings,
  toPublicSettings,
  updateSettings,
} from './settings.service.js';

/** Optional features that the client must hide when they are not configured. */
interface EnabledFeatures {
  isOnlinePaymentEnabled: boolean;
  isGoogleSignInEnabled: boolean;
}

export function createSettingsRouter(features: EnabledFeatures): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    sendData(res, { ...toPublicSettings(await getSettings()), ...features });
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
