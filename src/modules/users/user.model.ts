import { model, Schema, type HydratedDocument, type Types } from 'mongoose';
import { STAFF_TYPES, type StaffType } from '../staff/permissions.js';

export const USER_ROLES = ['customer', 'admin'] as const;
export const USER_STATUSES = ['active', 'inactive'] as const;

export type UserRole = (typeof USER_ROLES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];

export interface DeliveryAddress {
  addressLine: string;
  area: string;
  city: string;
}

/** An extra delivery address of a customer, such as the office. */
export interface SavedAddress extends DeliveryAddress {
  _id: Types.ObjectId;
  label: string;
  name: string;
  phone: string;
}

export interface User {
  authId: string;
  name: string;
  email: string;
  role: UserRole;
  /** What an administrator may do. Always null for customers. */
  staffType: StaffType | null;
  status: UserStatus;
  phone?: string | null;
  photoUrl?: string | null;
  address?: DeliveryAddress | null;
  savedAddresses: SavedAddress[];
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<User>;

const addressSchema = new Schema<DeliveryAddress>(
  {
    addressLine: { type: String, required: true },
    area: { type: String, required: true },
    city: { type: String, required: true },
  },
  { _id: false },
);

const savedAddressSchema = new Schema<SavedAddress>({
  label: { type: String, required: true },
  name: { type: String, required: true },
  phone: { type: String, required: true },
  addressLine: { type: String, required: true },
  area: { type: String, required: true },
  city: { type: String, required: true },
});

const userSchema = new Schema<User>(
  {
    authId: { type: String, required: true, unique: true, immutable: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    role: { type: String, enum: USER_ROLES, default: 'customer', required: true },
    staffType: { type: String, enum: [...STAFF_TYPES, null], default: null },
    status: { type: String, enum: USER_STATUSES, default: 'active', required: true },
    phone: String,
    photoUrl: String,
    address: addressSchema,
    savedAddresses: { type: [savedAddressSchema], default: [] },
  },
  { timestamps: true },
);

export const UserModel = model<User>('User', userSchema);
