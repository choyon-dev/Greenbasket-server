import { conflict } from '../../shared/errors/app-error.js';
import { isDuplicateKeyError } from '../../shared/errors/mongo-errors.js';
import type { Identity } from '../auth/identity-provider.js';
import { getPermissions } from '../staff/permissions.js';
import { UserModel, type UserDocument } from './user.model.js';
import type { UpdateProfileInput } from './user.schema.js';

function getInitialName({ name, email }: Identity): string {
  return name?.trim() || email.split('@')[0] || 'Customer';
}

/**
 * Returns the application profile of a verified identity and creates it on first use.
 * New profiles are always customers: the role comes from the model default.
 */
export async function findOrCreateUser(identity: Identity): Promise<UserDocument> {
  const email = identity.email.toLowerCase();

  try {
    const existing = await UserModel.findOne({ authId: identity.id });
    if (existing) {
      // The provider owns the email address, so follow a change that it has verified.
      if (existing.email !== email) {
        existing.email = email;
        await existing.save();
      }
      return existing;
    }

    return await UserModel.create({
      authId: identity.id,
      name: getInitialName(identity),
      email,
      photoUrl: identity.photoUrl ?? undefined,
    });
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;

    // Two first requests can race. The loser reads the profile that the winner created.
    const created = await UserModel.findOne({ authId: identity.id, email });
    if (created) return created;
    throw conflict('This account could not be linked. Please contact support.', 'ACCOUNT_CONFLICT');
  }
}

export async function updateProfile(
  user: UserDocument,
  input: UpdateProfileInput,
): Promise<UserDocument> {
  user.set(input);
  return user.save();
}

/** The fields of a profile that may leave the server. */
export function toProfile(user: UserDocument) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    staffType: user.staffType,
    permissions: getPermissions(user),
    phone: user.phone ?? null,
    photoUrl: user.photoUrl ?? null,
    address: user.address
      ? {
          addressLine: user.address.addressLine,
          area: user.address.area,
          city: user.address.city,
        }
      : null,
    createdAt: user.createdAt,
  };
}
