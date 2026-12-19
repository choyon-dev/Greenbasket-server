import type { IntegrationName } from '../../config/integration-schemas.js';

interface IntegrationField {
  name: string;
  label: string;
  hint: string;
  /** Secrets are never sent to the browser, only their last characters. */
  isSecret: boolean;
  isRequired: boolean;
}

interface IntegrationDescription {
  title: string;
  purpose: string;
  /** Where the administrator gets the keys. */
  helpUrl: string;
  fields: IntegrationField[];
}

/** What the dashboard shows for each service. The client builds its forms from this. */
export const INTEGRATIONS: Record<IntegrationName, IntegrationDescription> = {
  stripe: {
    title: 'Stripe',
    purpose: 'Online payment. Without it, customers can only pay cash on delivery.',
    helpUrl: 'https://dashboard.stripe.com/test/apikeys',
    fields: [
      {
        name: 'STRIPE_SECRET_KEY',
        label: 'Secret key',
        hint: 'From the test mode. It starts with sk_test_.',
        isSecret: true,
        isRequired: true,
      },
      {
        name: 'STRIPE_WEBHOOK_SECRET',
        label: 'Webhook signing secret',
        hint: 'Starts with whsec_. Needed for the live site, not on your own computer.',
        isSecret: true,
        isRequired: false,
      },
    ],
  },
  openrouter: {
    title: 'OpenRouter',
    purpose: 'The shopping assistant.',
    helpUrl: 'https://openrouter.ai/keys',
    fields: [
      {
        name: 'OPENROUTER_API_KEY',
        label: 'API key',
        hint: 'Set a spending limit for this key at OpenRouter.',
        isSecret: true,
        isRequired: true,
      },
      {
        name: 'OPENROUTER_MODELS',
        label: 'Models',
        hint: 'Names from openrouter.ai/models, separated by commas. The next is used when one fails.',
        isSecret: false,
        isRequired: true,
      },
    ],
  },
  cloudinary: {
    title: 'Cloudinary',
    purpose: 'Uploads of product images. Without it, you can still use image addresses.',
    helpUrl: 'https://console.cloudinary.com/settings/api-keys',
    fields: [
      {
        name: 'CLOUDINARY_CLOUD_NAME',
        label: 'Cloud name',
        hint: 'Shown at the top of the Cloudinary console.',
        isSecret: false,
        isRequired: true,
      },
      {
        name: 'CLOUDINARY_API_KEY',
        label: 'API key',
        hint: 'A long number.',
        isSecret: true,
        isRequired: true,
      },
      {
        name: 'CLOUDINARY_API_SECRET',
        label: 'API secret',
        hint: 'Belongs to the API key.',
        isSecret: true,
        isRequired: true,
      },
    ],
  },
  brevo: {
    title: 'Brevo',
    purpose: 'Emails for password resets and confirmations.',
    helpUrl: 'https://app.brevo.com/settings/keys/api',
    fields: [
      {
        name: 'BREVO_API_KEY',
        label: 'API key',
        hint: 'An API key, not an SMTP key.',
        isSecret: true,
        isRequired: true,
      },
      {
        name: 'EMAIL_FROM',
        label: 'Sender address',
        hint: 'An address that you confirmed as a sender at Brevo.',
        isSecret: false,
        isRequired: true,
      },
    ],
  },
};
