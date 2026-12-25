import { model, Schema, type HydratedDocument } from 'mongoose';

export const ASSISTANT_SETTINGS_ID = 'assistant';
export const ASSISTANT_TONES = ['friendly', 'brief'] as const;
export const ASSISTANT_LANGUAGES = ['auto', 'en', 'bn'] as const;
export const ASSISTANT_PROVIDERS = ['openrouter', 'anthropic'] as const;

export interface AssistantFaq {
  question: string;
  answer: string;
}

/** How the owner wants the shopping assistant to behave. One document. */
export interface AssistantSettings {
  _id: string;
  /** Off hides the chat without removing the keys of the model. */
  isEnabled: boolean;
  /** Null for the default name, "Shopping assistant". */
  name: string | null;
  /** The first message in the chat. Null for the default text. */
  greeting: string | null;
  /** Facts that are not in the store settings, written by the owner. */
  notes: string | null;
  faqs: AssistantFaq[];
  tone: (typeof ASSISTANT_TONES)[number];
  language: (typeof ASSISTANT_LANGUAGES)[number];
  /** Which connected provider answers first. */
  provider: (typeof ASSISTANT_PROVIDERS)[number];
  /** When the chosen provider fails, the other connected one answers. */
  usesFallback: boolean;
  updatedAt: Date;
}

const assistantSettingsSchema = new Schema<AssistantSettings>(
  {
    _id: { type: String, default: ASSISTANT_SETTINGS_ID },
    isEnabled: { type: Boolean, default: true },
    name: { type: String, default: null },
    greeting: { type: String, default: null },
    notes: { type: String, default: null },
    faqs: { type: [{ _id: false, question: String, answer: String }], default: [] },
    tone: { type: String, enum: ASSISTANT_TONES, default: 'friendly' },
    language: { type: String, enum: ASSISTANT_LANGUAGES, default: 'auto' },
    provider: { type: String, enum: ASSISTANT_PROVIDERS, default: 'openrouter' },
    usesFallback: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: false, updatedAt: true } },
);

export type AssistantSettingsDocument = HydratedDocument<AssistantSettings>;
export const AssistantSettingsModel = model<AssistantSettings>(
  'AssistantSettings',
  assistantSettingsSchema,
);
