import {
  ASSISTANT_SETTINGS_ID,
  AssistantSettingsModel,
  type AssistantSettingsDocument,
} from './assistant-settings.model.js';
import type { AssistantSettingsInput } from './assistant-settings.schema.js';

export const DEFAULT_ASSISTANT_NAME = 'Shopping assistant';

/** Returns the settings and creates them with the defaults on first use. */
export async function getAssistantSettings(): Promise<AssistantSettingsDocument> {
  const existing = await AssistantSettingsModel.findById(ASSISTANT_SETTINGS_ID);
  if (existing) return existing;
  // An upsert, so that simultaneous first requests still create one document.
  return AssistantSettingsModel.findByIdAndUpdate(
    ASSISTANT_SETTINGS_ID,
    {},
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
}

export async function updateAssistantSettings(
  input: Partial<AssistantSettingsInput>,
): Promise<AssistantSettingsDocument> {
  const settings = await getAssistantSettings();
  settings.set(input);
  return settings.save();
}

export function toAdminAssistantSettings(settings: AssistantSettingsDocument) {
  return {
    isEnabled: settings.isEnabled,
    name: settings.name,
    greeting: settings.greeting,
    notes: settings.notes,
    faqs: settings.faqs.map(({ question, answer }) => ({ question, answer })),
    tone: settings.tone,
    language: settings.language,
    provider: settings.provider,
    usesFallback: settings.usesFallback,
  };
}

/** What the chat in the shop needs. The notes and answers stay on the server. */
export function toPublicAssistantSettings(settings: AssistantSettingsDocument) {
  return { name: settings.name ?? DEFAULT_ASSISTANT_NAME, greeting: settings.greeting };
}
