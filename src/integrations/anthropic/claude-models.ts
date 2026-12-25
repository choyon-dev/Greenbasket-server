import Anthropic from '@anthropic-ai/sdk';
import type { SelectableModel } from '../../modules/integrations/assistant-model-catalogue.js';
import { createAnthropicClient } from './claude-assistant-model.js';

/** A typical question: instructions with about 20 products, and an answer with some reasoning. */
const INPUT_TOKENS = 2500;
const OUTPUT_TOKENS = 600;

/** US dollars per million tokens, input and output. The API does not list prices. */
const PRICES: Record<string, [number, number]> = {
  'claude-haiku-5-5': [0.1, 0.5],
  'claude-sonnet-5-6': [2, 10],
  'claude-sonnet-5-5': [2, 10],
  'claude-opus-5-6': [4, 20],
  'claude-opus-5-5': [4, 20],
  'claude-haiku-4-5': [1, 5],
};

function estimateCost(id: string): number | null {
  const price = PRICES[id];
  if (!price) return null;
  return ((price[0] * INPUT_TOKENS + price[1] * OUTPUT_TOKENS) / 1_000_000) * 1000;
}

/** The Claude models that the key may use, newest first. Returns null when the key is refused. */
export async function listClaudeModels(
  apiKey: string,
  fetchFn?: typeof fetch,
): Promise<SelectableModel[] | null> {
  const client = createAnthropicClient(apiKey, fetchFn);
  const models: SelectableModel[] = [];
  try {
    for await (const model of client.models.list({ limit: 100 })) {
      models.push({
        id: model.id,
        name: model.display_name,
        isFree: false,
        costPerThousandQuestions: estimateCost(model.id),
      });
    }
  } catch (error) {
    if (
      error instanceof Anthropic.AuthenticationError ||
      error instanceof Anthropic.PermissionDeniedError
    ) {
      return null;
    }
    throw error;
  }
  return models;
}
