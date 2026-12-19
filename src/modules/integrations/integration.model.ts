import { model, Schema, type HydratedDocument, type Types } from 'mongoose';
import { INTEGRATION_NAMES, type IntegrationName } from '../../config/integration-schemas.js';

/** The keys of one service. There is at most one record per service. */
export interface IntegrationRecord {
  _id: IntegrationName;
  /** All values together as encrypted JSON. The database never holds a readable key. */
  encryptedValues: string;
  /** Changes with every save, so that running code notices new keys. */
  version: string;
  updatedBy: Types.ObjectId;
  updatedAt: Date;
}

/** Who changed which keys, and when. Never the keys themselves. */
export interface IntegrationChange {
  integration: IntegrationName;
  action: 'saved' | 'removed';
  /** Names of the changed fields. */
  fields: string[];
  actorId: Types.ObjectId;
  createdAt: Date;
}

export type IntegrationChangeDocument = HydratedDocument<IntegrationChange>;

const integrationSchema = new Schema<IntegrationRecord>(
  {
    _id: { type: String, enum: INTEGRATION_NAMES, required: true },
    encryptedValues: { type: String, required: true },
    version: { type: String, required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

const integrationChangeSchema = new Schema<IntegrationChange>(
  {
    integration: { type: String, enum: INTEGRATION_NAMES, required: true },
    action: { type: String, enum: ['saved', 'removed'], required: true },
    fields: { type: [String], default: [] },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

integrationChangeSchema.index({ createdAt: -1 });

export const IntegrationModel = model<IntegrationRecord>(
  'Integration',
  integrationSchema,
  'integrations',
);
export const IntegrationChangeModel = model<IntegrationChange>(
  'IntegrationChange',
  integrationChangeSchema,
  'integrationChanges',
);
