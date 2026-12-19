import { randomUUID } from 'node:crypto';
import mongoose, { type Types } from 'mongoose';
import type { Env } from '../../config/env.js';
import {
  INTEGRATION_SCHEMAS,
  type IntegrationConfig,
  type IntegrationName,
  type RawValues,
} from '../../config/integration-schemas.js';
import type { Logger } from '../../config/logger.js';
import { decryptText, encryptText } from '../../shared/crypto/secret-box.js';
import { AppError } from '../../shared/errors/app-error.js';
import { IntegrationChangeModel, IntegrationModel } from './integration.model.js';

interface StoredIntegration {
  /** `unreadable`: saved with another encryption key, so the values must be entered again. */
  source: 'dashboard' | 'environment' | 'unreadable';
  values: RawValues;
  version: string;
  updatedAt: Date | null;
  updatedBy: Types.ObjectId | null;
}

interface StoreOptions {
  env: Pick<Env, 'SETTINGS_ENCRYPTION_KEY' | 'integrations'>;
  logger: Logger;
}

/** Keys from the dashboard come first. The environment is used for services without a record. */
export class IntegrationStore {
  private readonly encryptionKey: Buffer | undefined;

  constructor(private readonly options: StoreOptions) {
    this.encryptionKey = options.env.SETTINGS_ENCRYPTION_KEY;
  }

  /** Without an encryption key, the dashboard can show the services but not save them. */
  get canSave(): boolean {
    return this.encryptionKey !== undefined;
  }

  async read(name: IntegrationName): Promise<StoredIntegration | null> {
    const record = await IntegrationModel.findById(name);
    if (!record) {
      const values = this.options.env.integrations[name];
      return values
        ? {
            source: 'environment',
            values,
            version: 'environment',
            updatedAt: null,
            updatedBy: null,
          }
        : null;
    }

    const { version, updatedAt, updatedBy } = record;
    const values = this.decrypt(name, record.encryptedValues);
    return {
      source: values ? 'dashboard' : 'unreadable',
      values: values ?? {},
      version,
      updatedAt,
      updatedBy,
    };
  }

  /** The checked configuration with its version, or null when the service is off. */
  async getConfig<Name extends IntegrationName>(
    name: Name,
  ): Promise<{ config: IntegrationConfig<Name>; version: string } | null> {
    const stored = await this.read(name);
    if (!stored || stored.source === 'unreadable') return null;

    const result = INTEGRATION_SCHEMAS[name].safeParse(stored.values);
    if (!result.success) {
      this.options.logger.error({ integration: name }, 'Saved keys are not valid any more');
      return null;
    }
    return { config: result.data as IntegrationConfig<Name>, version: stored.version };
  }

  async save(
    name: IntegrationName,
    values: RawValues,
    changedFields: string[],
    actorId: Types.ObjectId,
  ): Promise<void> {
    if (!this.encryptionKey) {
      throw new AppError(
        503,
        'FEATURE_UNAVAILABLE',
        'Set SETTINGS_ENCRYPTION_KEY on the server to save keys here.',
      );
    }
    const encryptedValues = encryptText(JSON.stringify(values), this.encryptionKey, name);

    await mongoose.connection.transaction(async (session) => {
      await IntegrationModel.findByIdAndUpdate(
        name,
        { encryptedValues, version: randomUUID(), updatedBy: actorId },
        { upsert: true, session },
      );
      await new IntegrationChangeModel({
        integration: name,
        action: 'saved',
        fields: changedFields,
        actorId,
      }).save({ session });
    });
  }

  /** Returns false when nothing was saved. The service then uses the environment, or is off. */
  remove(name: IntegrationName, actorId: Types.ObjectId): Promise<boolean> {
    return mongoose.connection.transaction(async (session) => {
      const removed = await IntegrationModel.findByIdAndDelete(name, { session });
      if (!removed) return false;
      await new IntegrationChangeModel({ integration: name, action: 'removed', actorId }).save({
        session,
      });
      return true;
    });
  }

  private decrypt(name: IntegrationName, box: string): RawValues | null {
    try {
      if (!this.encryptionKey) throw new Error('SETTINGS_ENCRYPTION_KEY is not set');
      return JSON.parse(decryptText(box, this.encryptionKey, name)) as RawValues;
    } catch (error) {
      this.options.logger.error({ err: error, integration: name }, 'Saved keys cannot be read');
      return null;
    }
  }
}
