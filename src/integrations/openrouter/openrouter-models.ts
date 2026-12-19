import { z } from 'zod';
import type { SelectableModel } from '../../modules/integrations/assistant-model-catalogue.js';

const API_URL = 'https://openrouter.ai/api/v1';
const TIMEOUT_MS = 10_000;

/** A typical question: instructions with about 20 products, and an answer of about 150 words. */
const INPUT_TOKENS = 2000;
const OUTPUT_TOKENS = 300;

const keySchema = z.object({ data: z.object({}) });

const modelsSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      architecture: z.object({ output_modalities: z.array(z.string()) }),
      /** US dollars per token. Negative when the price depends on the chosen model. */
      pricing: z.object({ prompt: z.coerce.number(), completion: z.coerce.number() }),
    }),
  ),
});

async function getJson(fetchFn: typeof fetch, path: string, apiKey: string) {
  const response = await fetchFn(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error(`OpenRouter answered with HTTP ${response.status}`);
  return await response.json();
}

/**
 * All models that can answer in the shop, newest first. Leaves out models that create images or
 * sound, and the delayed "batch" variants. Returns null when the key is not accepted.
 */
export async function listOpenRouterModels(
  apiKey: string,
  fetchFn: typeof fetch = fetch,
): Promise<SelectableModel[] | null> {
  // The list itself is public, so the key is checked separately.
  const key = await getJson(fetchFn, '/key', apiKey);
  if (!key) return null;
  keySchema.parse(key);

  const { data } = modelsSchema.parse(await getJson(fetchFn, '/models', apiKey));
  return data
    .filter(
      ({ id, architecture }) =>
        architecture.output_modalities.join() === 'text' && !id.endsWith(':batch'),
    )
    .map(({ id, name, pricing }) => {
      const cost = pricing.prompt * INPUT_TOKENS + pricing.completion * OUTPUT_TOKENS;
      return {
        id,
        name,
        isFree: cost === 0,
        costPerThousandQuestions: cost < 0 ? null : cost * 1000,
      };
    });
}
