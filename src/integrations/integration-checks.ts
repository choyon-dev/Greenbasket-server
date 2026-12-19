import { v2 as cloudinary } from 'cloudinary';
import Stripe from 'stripe';
import { z } from 'zod';
import type { IntegrationChecks } from '../modules/integrations/integration-check.js';

const TIMEOUT_MS = 10_000;

const openRouterModelsSchema = z.object({ data: z.array(z.object({ id: z.string() })) });
const brevoSendersSchema = z.object({
  senders: z.array(z.object({ email: z.string(), active: z.boolean() })).default([]),
});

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

/** Small read-only requests. They send no money, no email and no question. */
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

    async openrouter({ OPENROUTER_API_KEY, OPENROUTER_MODELS }) {
      const headers = { Authorization: `Bearer ${OPENROUTER_API_KEY}` };
      const key = await getJson(fetchFn, 'https://openrouter.ai/api/v1/key', headers);
      if (isRefused(key.status)) return 'OpenRouter does not accept this key.';
      if (key.status !== 200) throw new Error(`HTTP ${key.status}`);

      const models = await getJson(fetchFn, 'https://openrouter.ai/api/v1/models', headers);
      const known = new Set(openRouterModelsSchema.parse(models.body).data.map(({ id }) => id));
      const unknown = OPENROUTER_MODELS.filter((model) => !known.has(model));
      return unknown.length > 0 ? `OpenRouter does not know: ${unknown.join(', ')}.` : null;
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
        const code = z.object({ error: z.object({ http_code: z.number() }) }).safeParse(error).data
          ?.error.http_code;
        if (code && code >= 400 && code < 500) return 'Cloudinary does not accept these keys.';
        throw new Error(`Cloudinary check failed with code ${code ?? 'unknown'}`, { cause: error });
      }
    },

    async brevo({ BREVO_API_KEY, EMAIL_FROM }) {
      const { status, body } = await getJson(fetchFn, 'https://api.brevo.com/v3/senders', {
        'api-key': BREVO_API_KEY,
      });
      if (isRefused(status)) return 'Brevo does not accept this key.';
      if (status !== 200) throw new Error(`HTTP ${status}`);

      const { senders } = brevoSendersSchema.parse(body);
      const isConfirmed = senders.some(
        ({ email, active }) => active && email.toLowerCase() === EMAIL_FROM.toLowerCase(),
      );
      return isConfirmed ? null : `${EMAIL_FROM} is not a confirmed sender at Brevo.`;
    },
  };
}
