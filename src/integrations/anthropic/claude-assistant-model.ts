import Anthropic from '@anthropic-ai/sdk';
import type { AnthropicConfig } from '../../config/integration-schemas.js';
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

const REQUEST_TIMEOUT_MS = 30_000;
/** Room for the model's own reasoning as well as the short answer. */
const MAX_OUTPUT_TOKENS = 4000;

const stringList = { type: 'array', items: { type: 'string' } } as const;
const nullableString = { type: ['string', 'null'] } as const;

/** The answer of the shop assistant. Structured outputs make Claude follow it exactly. */
const ANSWER_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    productIds: stringList,
    links: stringList,
    unmet: nullableString,
  },
  required: ['reply', 'productIds', 'links', 'unmet'],
  additionalProperties: false,
};

function action(type: string, properties: Record<string, unknown>) {
  return {
    type: 'object',
    properties: { type: { type: 'string', enum: [type] }, ...properties },
    required: ['type', ...Object.keys(properties)],
    additionalProperties: false,
  };
}

/** The answer in the customer account adds the actions that the customer confirms. */
const ACCOUNT_ANSWER_SCHEMA = {
  ...ANSWER_SCHEMA,
  properties: {
    ...ANSWER_SCHEMA.properties,
    actions: {
      type: 'array',
      items: {
        anyOf: [
          action('add_to_cart', {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: { productId: { type: 'string' }, quantity: { type: 'integer' } },
                required: ['productId', 'quantity'],
                additionalProperties: false,
              },
            },
          }),
          action('reorder', { orderNumber: { type: 'string' } }),
          action('open_order', { orderNumber: { type: 'string' } }),
          action('write_review', {
            productId: { type: 'string' },
            rating: { type: ['integer', 'null'] },
            text: { type: 'string' },
          }),
        ],
      },
    },
  },
  required: [...ANSWER_SCHEMA.required, 'actions'],
};

export function createAnthropicClient(apiKey: string, fetchFn?: typeof fetch): Anthropic {
  return new Anthropic({
    apiKey,
    timeout: REQUEST_TIMEOUT_MS,
    // The next model of the list is a better retry than waiting for the same one.
    maxRetries: 1,
    ...(fetchFn && { fetch: fetchFn }),
  });
}

/** No credit left (402), or too many requests (429). Waiting is the only cure. */
function isQuotaError(error: unknown): boolean {
  return (
    error instanceof Anthropic.PaymentRequiredError || error instanceof Anthropic.RateLimitError
  );
}

export function createClaudeAssistantModel(
  config: AnthropicConfig,
  fetchFn?: typeof fetch,
): AssistantModel {
  const client = createAnthropicClient(config.ANTHROPIC_API_KEY, fetchFn);

  async function ask(
    model: string,
    instructions: string,
    schema: object,
    data: object,
  ): Promise<AccountAssistantAnswer> {
    const message = await client.messages.create({
      model,
      max_tokens: MAX_OUTPUT_TOKENS,
      system: instructions,
      messages: [{ role: 'user', content: JSON.stringify(data) }],
      // Short shop answers need little reasoning, and customers are waiting.
      output_config: { effort: 'low', format: { type: 'json_schema', schema: { ...schema } } },
    });
    // A refusal, a cut-off or a schema failure leaves no answer to show.
    if (message.stop_reason !== 'end_turn') {
      throw new Error(`Claude stopped with ${message.stop_reason ?? 'no reason'}`);
    }
    const text = message.content.flatMap((block) => (block.type === 'text' ? [block.text] : []));
    return readAnswer(text.join(''));
  }

  /** Tries the models in order. A limit of the account stops at once: the others share it. */
  async function complete(
    instructions: string,
    schema: object,
    data: object,
  ): Promise<AccountAssistantAnswer> {
    let lastError: unknown;
    for (const model of config.ANTHROPIC_MODELS) {
      try {
        return await ask(model, instructions, schema, data);
      } catch (error) {
        if (isQuotaError(error)) throw new AssistantQuotaError('Claude limit reached');
        lastError = error;
      }
    }
    throw lastError;
  }

  return {
    async answer(request) {
      const { reply, productIds, links, unmet } = await complete(
        INSTRUCTIONS,
        ANSWER_SCHEMA,
        request,
      );
      return { reply, productIds, links, unmet };
    },
    helpWithAccount: (request) => complete(ACCOUNT_INSTRUCTIONS, ACCOUNT_ANSWER_SCHEMA, request),
  };
}
