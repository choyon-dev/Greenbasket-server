import { z } from 'zod';
import { passwordSchema } from '../auth/auth.schema.js';
import { USER_STATUSES } from '../users/user.model.js';
import { nameSchema } from '../users/user.schema.js';
import { STAFF_TYPES } from './permissions.js';

/** The password of the owner who makes the change. */
const confirmation = z.string().min(1, 'Enter your password.').max(128);
const tokenSchema = z.string().min(20).max(100);

export const changeStaffSchema = z
  .strictObject({
    staffType: z.enum(STAFF_TYPES).optional(),
    status: z.enum(USER_STATUSES).optional(),
    password: confirmation,
  })
  .refine(({ staffType, status }) => staffType ?? status, 'Send a change.');

export const inviteStaffSchema = z.strictObject({
  email: z.email('Enter a valid email address.').max(254).toLowerCase(),
  staffType: z.enum(STAFF_TYPES),
  password: confirmation,
});

export const confirmationSchema = z.strictObject({ password: confirmation });

export const checkInvitationSchema = z.strictObject({ token: tokenSchema });

export const acceptInvitationSchema = z.strictObject({
  token: tokenSchema,
  name: nameSchema,
  password: passwordSchema,
});
