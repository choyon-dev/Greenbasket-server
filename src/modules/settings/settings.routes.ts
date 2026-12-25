import { Router } from 'express';
import type { Logger } from '../../config/logger.js';
import { sendData } from '../../shared/http/responses.js';
import { noteActivity } from '../activity/activity.service.js';
import { asTaka, asText, asYesNo, describeChanges } from '../activity/describe-changes.js';
import { getCurrentUser } from '../auth/authenticate.js';
import {
  getAssistantSettings,
  toPublicAssistantSettings,
} from '../assistant/assistant-settings.service.js';
import { hasPublicPosts } from '../content/content-page.service.js';
import { describeConnections } from '../assistant/assistant-model-choice.js';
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
  isGoogleSignInEnabled: () => Promise<boolean>;
}

export function createSettingsRouter({
  services,
  isGoogleSignInEnabled,
}: SettingsRouterOptions): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const [settings, gateway, assistant, hasPosts, hasGoogle, emailSender, imageStorage, chat] =
      await Promise.all([
        getSettings(),
        services.getPaymentGateway(),
        services.getAssistantModels(),
        hasPublicPosts(),
        isGoogleSignInEnabled(),
        services.getEmailSender(),
        services.getImageStorage(),
        getAssistantSettings(),
      ]);
    sendData(res, {
      ...toPublicSettings(settings),
      // Optional features that the client must hide when they are not configured or empty.
      isGoogleSignInEnabled: hasGoogle,
      isOnlinePaymentEnabled: gateway !== null && settings.acceptsCardPayment,
      isAssistantEnabled: chat.isEnabled && describeConnections(assistant).isModelConnected,
      assistant: toPublicAssistantSettings(chat),
      hasBlog: hasPosts,
      // Sign-ups need a confirmation email, so the form shows only while emails can be sent.
      hasNewsletter: emailSender !== null,
      canUploadImages: imageStorage !== null,
    });
  });

  return router;
}

const LOGGED_FIELDS = {
  storeName: { label: 'Store name', format: asText },
  shortDescription: { label: 'Short description', format: asText },
  logoUrl: { label: 'Logo' },
  brandColour: { label: 'Brand colour', format: asText },
  contact: { label: 'Contact' },
  businessHours: { label: 'Opening hours', format: asText },
  supportInfo: { label: 'Help for customers' },
  socialLinks: { label: 'Social media' },
  deliveryCharge: { label: 'Delivery charge', format: asTaka },
  freeDeliveryThreshold: { label: 'Free delivery from', format: asTaka },
  deliveryAreas: { label: 'Delivery areas' },
  deliveryNote: { label: 'Note about delivery' },
  isAcceptingOrders: { label: 'Take new orders', format: asYesNo },
  acceptsCashOnDelivery: { label: 'Cash on delivery', format: asYesNo },
  acceptsCardPayment: { label: 'Card payment', format: asYesNo },
  minimumOrderAmount: { label: 'Smallest order', format: asTaka },
  notificationEmail: { label: 'Address for warnings', format: asText },
  defaultLowStockThreshold: { label: 'Low stock from', format: asText },
};

export function createAdminSettingsRouter(services: Services, logger: Logger): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const [settings, gateway] = await Promise.all([getSettings(), services.getPaymentGateway()]);
    sendData(res, { ...toAdminSettings(settings), isCardPaymentConnected: gateway !== null });
  });

  router.patch('/', async (req, res) => {
    const input = updateSettingsSchema.parse(req.body);
    const before = toAdminSettings(await getSettings());
    const settings = toAdminSettings(await updateSettings(input));
    await noteActivity(
      {
        actorId: getCurrentUser(req)._id,
        action: 'settings.updated',
        target: settings.storeName,
        changes: describeChanges(before, settings, LOGGED_FIELDS),
      },
      logger,
    );
    sendData(res, {
      ...settings,
      isCardPaymentConnected: (await services.getPaymentGateway()) !== null,
    });
  });

  return router;
}
