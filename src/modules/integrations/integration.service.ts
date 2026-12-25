import type { Types } from 'mongoose';
import { z } from 'zod';
import {
  INTEGRATION_NAMES,
  INTEGRATION_SCHEMAS,
  MAX_ASSISTANT_MODELS,
  type IntegrationConfig,
  type IntegrationName,
  type RawValues,
} from '../../config/integration-schemas.js';
import type { Logger } from '../../config/logger.js';
import { AppError, conflict } from '../../shared/errors/app-error.js';
import { getSkip, type Page, type PageRequest } from '../../shared/http/pagination.js';
import { PaymentModel } from '../payments/payment.model.js';
import { UserModel } from '../users/user.model.js';
import type { ListModels, ModelProvider, SelectableModel } from './assistant-model-catalogue.js';
import type { IntegrationChecks } from './integration-check.js';
import { INTEGRATIONS } from './integration-fields.js';
import type { IntegrationStore } from './integration-store.js';
import { IntegrationChangeModel } from './integration.model.js';

const VISIBLE_CHARACTERS = 4;
/** Shorter secrets would give away too much with their last characters. */
const MIN_LENGTH_FOR_HINT = 12;

function maskSecret(secret: string): string {
  return secret.length < MIN_LENGTH_FOR_HINT ? '••••' : `••••${secret.slice(-VISIBLE_CHARACTERS)}`;
}

function unreachable(title: string): AppError {
  return new AppError(
    502,
    'INTEGRATION_UNREACHABLE',
    `${title} cannot be reached right now. Nothing was changed. Please try again.`,
  );
}

/** Payments that only the current Stripe account can still check or send back. */
function countOpenPayments(): Promise<number> {
  return PaymentModel.countDocuments({
    provider: 'stripe',
    $or: [{ status: 'pending' }, { status: 'paid', refundStatus: 'required' }],
  });
}

async function getSavedKey(store: IntegrationStore, provider: ModelProvider) {
  if (provider === 'anthropic')
    return (await store.getConfig('anthropic'))?.config.ANTHROPIC_API_KEY;
  return (await store.getConfig('openrouter'))?.config.OPENROUTER_API_KEY;
}

interface IntegrationServiceOptions {
  store: IntegrationStore;
  checks: IntegrationChecks;
  listModels: ListModels;
  logger: Logger;
  clientUrl: string;
}

export interface SaveRequest {
  /** New values. A field that is missing keeps its value, and null clears it. */
  values: Record<string, string | null>;
  /** Set after the administrator accepted that open payments lose their connection. */
  acceptsOpenPayments: boolean;
}

/** Everything that the administrator can do with the keys of outside services. */
export class IntegrationService {
  constructor(private readonly options: IntegrationServiceOptions) {}

  async list() {
    const { store, clientUrl } = this.options;
    const integrations = await Promise.all(INTEGRATION_NAMES.map((name) => this.describe(name)));
    return {
      canSave: store.canSave,
      /** The payment notifications arrive through the address of the shop. */
      webhookUrl: `${clientUrl}/api/payments/webhook`,
      /** Google sends people back to this address after they sign in. */
      googleRedirectUrl: `${clientUrl}/api/auth/callback/google`,
      integrations,
    };
  }

  /** Whether the service has complete, readable keys. */
  async isConnected(name: IntegrationName): Promise<boolean> {
    return (await this.options.store.getConfig(name)) !== null;
  }

  async save(name: IntegrationName, request: SaveRequest, actorId: Types.ObjectId) {
    const { store } = this.options;
    const current = (await store.read(name))?.values ?? {};
    const values: RawValues = { ...current };
    for (const [field, value] of Object.entries(request.values)) {
      if (value === null) delete values[field];
      else values[field] = value;
    }
    const config = this.parse(name, values);

    const changedFields = INTEGRATIONS[name].fields
      .map((field) => field.name)
      .filter((field) => values[field] !== current[field]);
    if (changedFields.includes('STRIPE_SECRET_KEY')) {
      await this.assertNoOpenPayments(request.acceptsOpenPayments);
    }

    await this.check(name, config);
    await store.save(name, values, changedFields, actorId);
    return this.describe(name);
  }

  async remove(name: IntegrationName, acceptsOpenPayments: boolean, actorId: Types.ObjectId) {
    if (name === 'stripe') await this.assertNoOpenPayments(acceptsOpenPayments);
    await this.options.store.remove(name, actorId);
    return this.describe(name);
  }

  /** Checks the keys that are in use now. */
  async test(name: IntegrationName): Promise<void> {
    const current = await this.options.store.getConfig(name);
    if (!current) throw conflict('Enter the keys first.', 'INTEGRATION_OFF');
    await this.check(name, current.config);
  }

  /** Uses a key that was just entered, or else the saved one. */
  async listAssistantModels(provider: ModelProvider, enteredKey: string | undefined) {
    const { store, listModels, logger } = this.options;
    const { title } = INTEGRATIONS[provider];
    const apiKey = enteredKey ?? (await getSavedKey(store, provider));
    if (!apiKey) throw conflict('Enter the API key first.', 'INTEGRATION_OFF');

    let models: SelectableModel[] | null;
    try {
      models = await listModels(apiKey, provider);
    } catch (error) {
      logger.error({ err: error, provider }, 'Models could not be loaded');
      throw unreachable(title);
    }
    if (!models) {
      throw new AppError(400, 'INTEGRATION_REJECTED', `${title} does not accept this key.`);
    }
    return { models, maxModels: MAX_ASSISTANT_MODELS };
  }

  async listChanges(request: PageRequest): Promise<Page<unknown>> {
    const [changes, totalItems] = await Promise.all([
      IntegrationChangeModel.find()
        .sort({ createdAt: -1, _id: -1 })
        .skip(getSkip(request))
        .limit(request.limit),
      IntegrationChangeModel.countDocuments(),
    ]);
    const people = await UserModel.find({ _id: { $in: changes.map(({ actorId }) => actorId) } });
    const names = new Map(people.map((person) => [person.id, person.name]));

    const items = changes.map(({ id, integration, action, fields, actorId, createdAt }) => ({
      id: id,
      title: INTEGRATIONS[integration].title,
      action,
      fields: INTEGRATIONS[integration].fields
        .filter(({ name }) => fields.includes(name))
        .map(({ label }) => label),
      changedBy: names.get(actorId.toString()) ?? null,
      createdAt,
    }));
    return { items, totalItems };
  }

  private async describe(name: IntegrationName) {
    const stored = await this.options.store.read(name);
    const { fields, ...description } = INTEGRATIONS[name];
    const person = stored?.updatedBy && (await UserModel.findById(stored.updatedBy));
    return {
      name,
      ...description,
      status: stored?.source ?? 'off',
      fields: fields.map((field) => {
        const value = stored?.values[field.name];
        return {
          ...field,
          value: value && field.kind === 'secret' ? maskSecret(value) : (value ?? null),
        };
      }),
      updatedAt: stored?.updatedAt ?? null,
      updatedBy: person?.name ?? null,
      openPayments: name === 'stripe' ? await countOpenPayments() : 0,
    };
  }

  private parse(name: IntegrationName, values: RawValues): IntegrationConfig<IntegrationName> {
    const missing = INTEGRATIONS[name].fields.filter(
      (field) => field.isRequired && !values[field.name],
    );
    if (missing.length > 0) {
      throw new z.ZodError(
        missing.map((field) => ({
          code: 'custom',
          path: [field.name],
          message: 'Fill in this field.',
          input: undefined,
        })),
      );
    }
    return INTEGRATION_SCHEMAS[name].parse(values);
  }

  private async assertNoOpenPayments(isAccepted: boolean): Promise<void> {
    if (isAccepted) return;
    const count = await countOpenPayments();
    if (count === 0) return;
    throw conflict(
      `${count} payments or refunds are still open. Keys of another Stripe account cannot finish them.`,
      'OPEN_PAYMENTS',
    );
  }

  private async check(
    name: IntegrationName,
    config: IntegrationConfig<IntegrationName>,
  ): Promise<void> {
    // The name and the configuration belong together, which the type system cannot follow here.
    const runCheck = this.options.checks[name] as (value: unknown) => Promise<string | null>;
    const { title } = INTEGRATIONS[name];

    let problem: string | null;
    try {
      problem = await runCheck(config);
    } catch (error) {
      this.options.logger.error({ err: error, integration: name }, 'Integration check failed');
      throw unreachable(title);
    }
    if (problem) throw new AppError(400, 'INTEGRATION_REJECTED', problem);
  }
}
