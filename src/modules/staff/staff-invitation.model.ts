import { model, Schema, type HydratedDocument, type Types } from 'mongoose';
import { STAFF_TYPES, type StaffType } from './permissions.js';

export interface StaffInvitation {
  email: string;
  staffType: StaffType;
  /** Only a hash: somebody who reads the database cannot use the link. */
  tokenHash: string;
  expiresAt: Date;
  invitedBy: Types.ObjectId;
  createdAt: Date;
}

export type StaffInvitationDocument = HydratedDocument<StaffInvitation>;

const staffInvitationSchema = new Schema<StaffInvitation>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    staffType: { type: String, enum: STAFF_TYPES, required: true },
    tokenHash: { type: String, required: true, unique: true },
    // MongoDB removes invitations some time after they have ended.
    expiresAt: { type: Date, required: true, expires: 0 },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

export const StaffInvitationModel = model<StaffInvitation>(
  'StaffInvitation',
  staffInvitationSchema,
  'staffInvitations',
);
