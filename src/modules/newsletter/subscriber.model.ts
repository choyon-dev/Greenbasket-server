import { model, Schema, type HydratedDocument } from 'mongoose';

export const SUBSCRIBER_STATUSES = ['pending', 'confirmed'] as const;
export type SubscriberStatus = (typeof SUBSCRIBER_STATUSES)[number];

/** Somebody who asked for the newsletter. Only confirmed addresses may receive it. */
export interface Subscriber {
  email: string;
  status: SubscriberStatus;
  /** SHA-256 of the link in the confirmation email. The link itself is never stored. */
  confirmTokenHash: string | null;
  confirmTokenExpiresAt: Date | null;
  /** SHA-256 of the link that ends the subscription. */
  unsubscribeTokenHash: string;
  confirmedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type SubscriberDocument = HydratedDocument<Subscriber>;

const subscriberSchema = new Schema<Subscriber>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    status: { type: String, enum: SUBSCRIBER_STATUSES, default: 'pending', required: true },
    confirmTokenHash: { type: String, default: null },
    confirmTokenExpiresAt: { type: Date, default: null },
    unsubscribeTokenHash: { type: String, required: true },
    confirmedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

subscriberSchema.index({ confirmTokenHash: 1 }, { sparse: true });
subscriberSchema.index({ unsubscribeTokenHash: 1 });
subscriberSchema.index({ createdAt: -1 });

export const SubscriberModel = model<Subscriber>('Subscriber', subscriberSchema, 'subscribers');
