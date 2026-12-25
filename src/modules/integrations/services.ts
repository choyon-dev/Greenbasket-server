import { AppError } from '../../shared/errors/app-error.js';
import type { AssistantModels } from '../assistant/assistant-model-choice.js';
import type { EmailSender } from '../email/email-sender.js';
import type { PaymentGateway } from '../payments/payment-gateway.js';
import type { ImageStorage } from '../uploads/image-storage.js';

/**
 * The outside services in their current configuration. They are asked for each time they are
 * needed, because the administrator can change the keys while the server runs. Null means that a
 * service is not configured.
 */
export interface Services {
  getPaymentGateway(): Promise<PaymentGateway | null>;
  /** Every provider of the assistant. The owner chooses which one answers. */
  getAssistantModels(): Promise<AssistantModels>;
  getImageStorage(): Promise<ImageStorage | null>;
  getEmailSender(): Promise<EmailSender | null>;
}

/** Stops a request that needs a service which is not configured. */
export function requireService<Service>(service: Service | null, message: string): Service {
  if (!service) throw new AppError(503, 'FEATURE_UNAVAILABLE', message);
  return service;
}
