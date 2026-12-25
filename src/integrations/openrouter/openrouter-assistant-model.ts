import { z } from 'zod';
import type { OpenRouterConfig } from '../../config/integration-schemas.js';
import {
  AssistantQuotaError,
  type AccountAssistantAnswer,
  type AssistantModel,
} from '../../modules/assistant/assistant-model.js';
import {
  ACCOUNT_INSTRUCTIONS,
  INSTRUCTIONS,
  readAnswer,
} from '../../modules/assistant/assistant-prompts.js';

const API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const REQUEST_TIMEOUT_MS = 30_000;
const MAX_OUTPUT_TOKENS = 2000;

const errorSchema = z.object({ code: z.union([z.number(), z.string()]).optional() });

/** A failure of the model can arrive with HTTP 200, at the top or inside the first choice. */
const responseSchema = z.object({
  error: errorSchema.nullish(),
  choices: z
    .array(
      z.object({
        error: errorSchema.nullish(),
        message: z.object({ content: z.string().nullish() }).nullish(),
      }),
    )
    .optional(),
});

/** 402: no credits left. 429: too many requests, or the daily limit of free models. */
function isQuotaCode(code: number | string | undefined): boolean {
  return Number(code) === 402 || Number(code) === 429;
}

export function createOpenRouterAssistantModel(
  config: OpenRouterConfig,
  fetchFn: typeof fetch = fetch,
): AssistantModel {
  async function complete(instructions: string, data: object): Promise<AccountAssistantAnswer> {
    const response = await fetchFn(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.OPENROUTER_API_KEY}`,
      },
      body: JSON.stringify({
        // The next model is used when one is overloaded or refuses.
        models: config.OPENROUTER_MODELS,
        messages: [
          { role: 'system', content: instructions },
          { role: 'user', content: JSON.stringify(data) },
        ],
        temperature: 0.3,
        max_tokens: MAX_OUTPUT_TOKENS,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (isQuotaCode(response.status)) throw new AssistantQuotaError('OpenRouter limit reached');
    if (!response.ok) throw new Error(`OpenRouter answered with HTTP ${response.status}`);

    const { error, choices } = responseSchema.parse(await response.json());
    const choice = choices?.[0];
    const failure = error ?? choice?.error;
    if (failure) {
      if (isQuotaCode(failure.code)) throw new AssistantQuotaError('OpenRouter limit reached');
      throw new Error(`The model failed with code ${failure.code ?? 'unknown'}`);
    }
    return readAnswer(choice?.message?.content ?? '');
  }

  return {
    async answer(request) {
      const { reply, productIds, links, unmet } = await complete(INSTRUCTIONS, request);
      return { reply, productIds, links, unmet };
    },
    helpWithAccount: (request) => complete(ACCOUNT_INSTRUCTIONS, request),
  };
}
