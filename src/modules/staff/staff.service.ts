import mongoose, { type Types } from 'mongoose';
import { conflict, notFound } from '../../shared/errors/app-error.js';
import { recordActivity } from '../activity/activity.service.js';
import type { IdentityProvider } from '../auth/identity-provider.js';
import { UserModel, type UserDocument, type UserStatus } from '../users/user.model.js';
import { STAFF_TYPE_DESCRIPTIONS, type StaffType } from './permissions.js';

const STAFF_ONLY = { role: 'admin' } as const;
const ACTIVE_OWNERS = { ...STAFF_ONLY, staffType: 'owner', status: 'active' } as const;

export function listStaff(): Promise<UserDocument[]> {
  return UserModel.find(STAFF_ONLY).sort({ status: 1, createdAt: 1 });
}

interface StaffChange {
  staffType?: StaffType;
  status?: UserStatus;
}

/** Changes the access of another staff member. The store always keeps an active owner. */
export async function changeStaff(
  identityProvider: IdentityProvider,
  staffId: string,
  change: StaffChange,
  actorId: Types.ObjectId,
): Promise<UserDocument> {
  // Also keeps owners from locking themselves out by accident.
  if (actorId.equals(staffId)) {
    throw conflict('You cannot change your own access. Ask another owner.', 'OWN_ACCESS');
  }

  const changed = await mongoose.connection.transaction(async (session) => {
    const person = await UserModel.findOne({ ...STAFF_ONLY, _id: staffId }, undefined, { session });
    if (!person) throw notFound('This staff member does not exist.');
    const before = { staffType: person.staffType, status: person.status };

    // Writing to every active owner makes two owners who remove each other at the same moment
    // collide. One of the changes then runs again and sees the result of the other.
    const owners = await UserModel.updateMany(
      ACTIVE_OWNERS,
      { $set: { updatedAt: new Date() } },
      { session },
    );
    person.set(change);
    const wasOwner = before.staffType === 'owner' && before.status === 'active';
    const isOwner = person.staffType === 'owner' && person.status === 'active';
    if (wasOwner && !isOwner && owners.matchedCount <= 1) {
      throw conflict('The store needs at least one active owner.', 'LAST_OWNER');
    }
    await person.save({ session });

    const entry = { actorId, target: person.name };
    if (person.staffType !== before.staffType) {
      const getLabel = (type: StaffType | null) =>
        type ? STAFF_TYPE_DESCRIPTIONS[type].label : 'no access';
      await recordActivity(
        {
          ...entry,
          action: 'staff.typeChanged',
          changes: [
            { label: 'Access', from: getLabel(before.staffType), to: getLabel(person.staffType) },
          ],
        },
        session,
      );
    }
    if (person.status !== before.status) {
      const action = person.status === 'active' ? 'staff.activated' : 'staff.deactivated';
      await recordActivity({ ...entry, action }, session);
    }
    return person;
  });

  // The status already blocks every request. Without this, old sessions would work again after a
  // later activation.
  if (changed.status === 'inactive') await identityProvider.endSessions(changed.authId);
  return changed;
}

export function toStaffMember(person: UserDocument) {
  return {
    id: person.id,
    name: person.name,
    email: person.email,
    staffType: person.staffType,
    status: person.status,
    createdAt: person.createdAt,
  };
}
