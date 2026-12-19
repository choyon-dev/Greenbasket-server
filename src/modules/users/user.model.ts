import { model, Schema, type HydratedDocument } from 'mongoose';

export const USER_ROLES = ['customer', 'admin'] as const;
export const USER_STATUSES = ['active', 'inactive'] as const;

export type UserRole = (typeof USER_ROLES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];

export interface DeliveryAddress {
  addressLine: string;
  area: string;
  city: string;
}

export interface User {
  authId: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  phone?: string | null;
  photoUrl?: string | null;
  address?: DeliveryAddress | null;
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

const userSchema = new Schema<User>(
  {
    authId: { type: String, required: true, unique: true, immutable: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    role: { type: String, enum: USER_ROLES, default: 'customer', required: true },
    status: { type: String, enum: USER_STATUSES, default: 'active', required: true },
    phone: String,
    photoUrl: String,
    address: addressSchema,
  },
  { timestamps: true },
);

export const UserModel = model<User>('User', userSchema);
