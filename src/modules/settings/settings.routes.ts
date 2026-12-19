import { Router } from 'express';
import { sendData } from '../../shared/http/responses.js';
import type { Services } from '../integrations/services.js';
import { updateSettingsSchema } from './settings.schema.js';
import {
  getSettings,
  toAdminSettings,
  toPublicSettings,
  updateSettings,
} from './settings.service.js';

interface SettingsRouterOptions {
  services: Services;
  isGoogleSignInEnabled: boolean;
}

export function createSettingsRouter({
  services,
  isGoogleSignInEnabled,
}: SettingsRouterOptions): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const [settings, gateway, assistant] = await Promise.all([
      getSettings(),
      services.getPaymentGateway(),
      services.getAssistantModel(),
    ]);
    sendData(res, {
      ...toPublicSettings(settings),
      // Optional features that the client must hide when they are not configured.
      isGoogleSignInEnabled,
      isOnlinePaymentEnabled: gateway !== null,
      isAssistantEnabled: assistant !== null,
    });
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
