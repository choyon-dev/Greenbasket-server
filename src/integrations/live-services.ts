import type { IntegrationConfig, IntegrationName } from '../config/integration-schemas.js';
import type { EmailSender } from '../modules/email/email-sender.js';
import type { IntegrationStore } from '../modules/integrations/integration-store.js';
import type { Services } from '../modules/integrations/services.js';
import { createBrevoEmailSender } from './brevo/brevo-email-sender.js';
import { createCloudinaryImageStorage } from './cloudinary/cloudinary-image-storage.js';
import { createClaudeAssistantModel } from './anthropic/claude-assistant-model.js';
import { createOpenRouterAssistantModel } from './openrouter/openrouter-assistant-model.js';
import { createStripeGateway } from './stripe/stripe-gateway.js';

interface LiveServicesOptions {
  store: IntegrationStore;
  clientUrl: string;
  /** Used while no email service is configured. */
  fallbackEmailSender: EmailSender | null;
}

/** Creates a service once, and again only after its keys have changed. */
function createCache<Name extends IntegrationName, Service>(
  store: IntegrationStore,
  name: Name,
  create: (config: IntegrationConfig<Name>) => Service,
): () => Promise<Service | null> {
  let cached: { version: string; service: Service } | undefined;

  return async () => {
    const current = await store.getConfig(name);
    if (!current) return null;
    if (cached?.version !== current.version) {
      cached = { version: current.version, service: create(current.config) };
    }
    return cached.service;
  };
}

export function createLiveServices({
  store,
  clientUrl,
  fallbackEmailSender,
}: LiveServicesOptions): Services {
  const getBrevo = createCache(store, 'brevo', (config) => createBrevoEmailSender(config));
  const getOpenRouter = createCache(store, 'openrouter', (config) =>
    createOpenRouterAssistantModel(config),
  );
  const getClaude = createCache(store, 'anthropic', (config) => createClaudeAssistantModel(config));
  return {
    getPaymentGateway: createCache(store, 'stripe', (config) =>
      createStripeGateway(config, clientUrl),
    ),
    getAssistantModels: async () => {
      const [openrouter, anthropic] = await Promise.all([getOpenRouter(), getClaude()]);
      return { openrouter, anthropic };
    },
    getImageStorage: createCache(store, 'cloudinary', (config) =>
      createCloudinaryImageStorage(config),
    ),
    getEmailSender: async () => (await getBrevo()) ?? fallbackEmailSender,
  };
}
