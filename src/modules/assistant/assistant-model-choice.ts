import type { Logger } from '../../config/logger.js';
import type { ModelProvider } from '../integrations/assistant-model-catalogue.js';
import type { Services } from '../integrations/services.js';
import type { AssistantModel } from './assistant-model.js';

export type AssistantModels = Record<ModelProvider, AssistantModel | null>;

/** Which provider answers, as the owner chose it on the Assistant page. */
export interface ModelChoice {
  provider: ModelProvider;
  /** When the chosen provider fails, the other one answers, if it is connected. */
  usesFallback: boolean;
}

const OTHER: Record<ModelProvider, ModelProvider> = {
  openrouter: 'anthropic',
  anthropic: 'openrouter',
};

function withFallback(
  primary: AssistantModel,
  backup: AssistantModel,
  provider: ModelProvider,
  logger: Logger,
): AssistantModel {
  async function run<Result>(ask: (model: AssistantModel) => Promise<Result>): Promise<Result> {
    try {
      return await ask(primary);
    } catch (error) {
      logger.warn({ err: error, provider }, 'Assistant provider failed, trying the other one');
      return ask(backup);
    }
  }
  return {
    answer: (request) => run((model) => model.answer(request)),
    helpWithAccount: (request) => run((model) => model.helpWithAccount(request)),
  };
}

/**
 * The model that answers. A chosen provider that is not connected gives way to the other one, so
 * removing a key never silences the assistant while another key is saved.
 */
export function chooseAssistantModel(
  models: AssistantModels,
  { provider, usesFallback }: ModelChoice,
  logger: Logger,
): AssistantModel | null {
  const primary = models[provider];
  const backup = models[OTHER[provider]];
  if (!primary) return backup;
  if (!backup || !usesFallback) return primary;
  return withFallback(primary, backup, provider, logger);
}

export async function loadAssistantModel(
  services: Services,
  choice: ModelChoice,
  logger: Logger,
): Promise<AssistantModel | null> {
  return chooseAssistantModel(await services.getAssistantModels(), choice, logger);
}

export function describeConnections(models: AssistantModels) {
  return {
    isModelConnected: models.openrouter !== null || models.anthropic !== null,
    connectedProviders: (Object.keys(models) as ModelProvider[]).filter((name) => models[name]),
  };
}
