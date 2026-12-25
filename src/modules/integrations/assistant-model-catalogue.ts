/** A language model that the administrator can choose. */
export interface SelectableModel {
  id: string;
  name: string;
  isFree: boolean;
  /** A rough estimate in US dollars, or null when the price depends on the question. */
  costPerThousandQuestions: number | null;
}

/** The integrations that can answer as the shopping assistant. */
export const MODEL_PROVIDERS = ['openrouter', 'anthropic'] as const;
export type ModelProvider = (typeof MODEL_PROVIDERS)[number];

/** Lists the models of the provider. Returns null when the key is not accepted. */
export type ListModels = (
  apiKey: string,
  provider: ModelProvider,
) => Promise<SelectableModel[] | null>;
