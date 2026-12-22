import type { IntegrationName } from '../../config/integration-schemas.js';

interface IntegrationField {
  name: string;
  label: string;
  hint: string;
  /**
   * How the field is entered. `secret`: never sent to the browser, only its last characters.
   * `models`: chosen from the list of the provider.
   */
  kind: 'text' | 'secret' | 'models';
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
        kind: 'secret',
        isRequired: true,
      },
      {
        name: 'STRIPE_WEBHOOK_SECRET',
        label: 'Webhook signing secret',
        hint: 'Starts with whsec_. Needed for the live site, not on your own computer.',
        kind: 'secret',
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
        kind: 'secret',
        isRequired: true,
      },
      {
        name: 'OPENROUTER_MODELS',
        label: 'Models',
        hint: 'The first one answers. The others are used when it fails.',
        kind: 'models',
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
        kind: 'text',
        isRequired: true,
      },
      {
        name: 'CLOUDINARY_API_KEY',
        label: 'API key',
        hint: 'A long number.',
        kind: 'secret',
        isRequired: true,
      },
      {
        name: 'CLOUDINARY_API_SECRET',
        label: 'API secret',
        hint: 'Belongs to the API key.',
        kind: 'secret',
        isRequired: true,
      },
    ],
  },
  google: {
    title: 'Google sign-in',
    purpose: 'Lets customers sign in with their Google account. Without it, they use a password.',
    helpUrl: 'https://console.cloud.google.com/apis/credentials',
    fields: [
      {
        name: 'GOOGLE_CLIENT_ID',
        label: 'Client ID',
        hint: 'Of an OAuth client of the type "Web application". It ends with .apps.googleusercontent.com.',
        kind: 'text',
        isRequired: true,
      },
      {
        name: 'GOOGLE_CLIENT_SECRET',
        label: 'Client secret',
        hint: 'Shown next to the client ID.',
        kind: 'secret',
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
        kind: 'secret',
        isRequired: true,
      },
      {
        name: 'EMAIL_FROM',
        label: 'Sender address',
        hint: 'An address that you confirmed as a sender at Brevo.',
        kind: 'text',
        isRequired: true,
      },
    ],
  },
};
