import { v2 as cloudinary } from 'cloudinary';
import Stripe from 'stripe';
import { z } from 'zod';
import {
  AssistantQuotaError,
  type AssistantRequest,
} from '../modules/assistant/assistant-model.js';
import type { IntegrationChecks } from '../modules/integrations/integration-check.js';

import { SAMPLE_STORE } from '../modules/assistant/sample-store.js';
import { listClaudeModels } from './anthropic/claude-models.js';
import { createOpenRouterAssistantModel } from './openrouter/openrouter-assistant-model.js';
import { listOpenRouterModels } from './openrouter/openrouter-models.js';

const TIMEOUT_MS = 10_000;

/** Brevo refuses a good key from an address that is not on its list of authorised IPs. */
export function explainBrevoRefusal(reason = ''): string {
  if (/IP address/i.test(reason)) {
    return 'Brevo blocks requests from this server. Under Security, Authorised IPs at Brevo, turn off the blocking of unknown addresses.';
  }
  if (/key not found/i.test(reason)) {
    return 'Brevo does not know this key. Use an API key, which starts with xkeysib-, not an SMTP key.';
  }
  return reason ? `Brevo does not accept this key: ${reason}` : 'Brevo does not accept this key.';
}

/** Says which of the three Cloudinary values is wrong, from the reason Cloudinary gives. */
export function explainCloudinaryRefusal(reason = ''): string {
  if (/api_secret/i.test(reason)) return 'The API secret does not belong to this API key.';
  if (/api_key/i.test(reason)) return 'Cloudinary does not know this API key.';
  if (/cloud_name|cloud name/i.test(reason))
    return 'The cloud name does not belong to this API key.';
  return reason
    ? `Cloudinary does not accept these keys: ${reason}`
    : 'Cloudinary does not accept these keys.';
}

const brevoSendersSchema = z.object({
  senders: z.array(z.object({ email: z.string(), active: z.boolean() })).default([]),
});

const TEST_QUESTION: AssistantRequest = {
  store: SAMPLE_STORE,
  question: 'Say hello in one word.',
  history: [],
  matches: [],
  others: [],
  offers: [],
};

async function getJson(
  fetchFn: typeof fetch,
  url: string,
  headers: Record<string, string>,
): Promise<{ status: number; body: unknown }> {
  const response = await fetchFn(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (response.status >= 500) throw new Error(`HTTP ${response.status}`);
  return { status: response.status, body: await response.json().catch(() => undefined) };
}

const isRefused = (status: number) => status === 401 || status === 403;

/** Small requests. They move no money and send no email. The assistant gets one short question. */
export function createIntegrationChecks(fetchFn: typeof fetch = fetch): IntegrationChecks {
  return {
    async stripe({ STRIPE_SECRET_KEY }) {
      const stripe = new Stripe(STRIPE_SECRET_KEY, {
        timeout: TIMEOUT_MS,
        telemetry: false,
        httpClient: Stripe.createFetchHttpClient(fetchFn),
      });
      try {
        await stripe.checkout.sessions.list({ limit: 1 });
        return null;
      } catch (error) {
        if (error instanceof Stripe.errors.StripeAuthenticationError) {
          return 'Stripe does not accept this secret key.';
        }
        if (error instanceof Stripe.errors.StripePermissionError) {
          return 'This key may not use Stripe Checkout. Use the standard secret key.';
        }
        throw error;
      }
    },

    async openrouter(config) {
      const models = await listOpenRouterModels(config.OPENROUTER_API_KEY, fetchFn);
      if (!models) return 'OpenRouter does not accept this key.';

      const known = new Set(models.map(({ id }) => id));
      const unknown = config.OPENROUTER_MODELS.filter((model) => !known.has(model));
      if (unknown.length > 0) return `These models are not available: ${unknown.join(', ')}.`;

      try {
        await createOpenRouterAssistantModel(config, fetchFn).answer(TEST_QUESTION);
        return null;
      } catch (error) {
        // The limit of today says nothing about the key and the models.
        if (error instanceof AssistantQuotaError) return null;
        return 'The key works, but the chosen models did not answer. Choose another model, or check the privacy settings at OpenRouter, which can block free models.';
      }
    },

    /** Free: it reads the model list only. The Try it box of the assistant asks a real question. */
    async anthropic(config) {
      const models = await listClaudeModels(config.ANTHROPIC_API_KEY, fetchFn);
      if (!models) return 'Anthropic does not accept this key.';

      const known = new Set(models.map(({ id }) => id));
      const unknown = config.ANTHROPIC_MODELS.filter((model) => !known.has(model));
      if (unknown.length > 0) return `These models are not available: ${unknown.join(', ')}.`;
      return null;
    },

    async cloudinary(config) {
      try {
        await cloudinary.api.ping({
          cloud_name: config.CLOUDINARY_CLOUD_NAME,
          api_key: config.CLOUDINARY_API_KEY,
          api_secret: config.CLOUDINARY_API_SECRET,
          timeout: TIMEOUT_MS,
        });
        return null;
      } catch (error) {
        // Cloudinary rejects with a plain object instead of an error.
        const refusal = z
          .object({ error: z.object({ http_code: z.number(), message: z.string().optional() }) })
          .safeParse(error).data?.error;
        const code = refusal?.http_code;
        if (code && code >= 400 && code < 500) return explainCloudinaryRefusal(refusal.message);
        throw new Error(`Cloudinary check failed with code ${code ?? 'unknown'}`, { cause: error });
      }
    },

    /**
     * Exchanges a code that cannot be valid. Google answers invalid_client when the ID or the
     * secret is wrong, and invalid_grant when only the code is.
     */
    async google({ GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET }) {
      const response = await fetchFn('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code: 'greenbasket-connection-check',
          client_id: GOOGLE_CLIENT_ID,
          client_secret: GOOGLE_CLIENT_SECRET,
          redirect_uri: 'https://localhost/check',
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.status >= 500) throw new Error(`HTTP ${response.status}`);
      const { error } = z
        .object({ error: z.string().optional() })
        .catch({})
        .parse(await response.json().catch(() => ({})));
      if (error === 'invalid_client' || error === 'unauthorized_client') {
        return 'Google does not accept this client ID and secret.';
      }
      if (error === 'invalid_grant' || error === 'redirect_uri_mismatch') return null;
      throw new Error(`Unexpected answer from Google: ${error ?? response.status}`);
    },

    async brevo({ BREVO_API_KEY, EMAIL_FROM }) {
      const { status, body } = await getJson(fetchFn, 'https://api.brevo.com/v3/senders', {
        'api-key': BREVO_API_KEY,
      });
      if (isRefused(status)) {
        return explainBrevoRefusal(z.object({ message: z.string() }).safeParse(body).data?.message);
      }
      if (status !== 200) throw new Error(`HTTP ${status}`);

      const { senders } = brevoSendersSchema.parse(body);
      const isConfirmed = senders.some(
        ({ email, active }) => active && email.toLowerCase() === EMAIL_FROM.toLowerCase(),
      );
      return isConfirmed ? null : `${EMAIL_FROM} is not a confirmed sender at Brevo.`;
    },
  };
}
