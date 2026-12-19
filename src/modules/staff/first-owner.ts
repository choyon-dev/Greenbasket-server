import { UserModel } from '../users/user.model.js';

/**
 * Administrators from the time before staff types become owners. This happens only while the store
 * has no owner at all, so it can never give more access later.
 */
export async function ensureOwnerExists(): Promise<void> {
  if (await UserModel.exists({ role: 'admin', staffType: 'owner' })) return;
  await UserModel.updateMany({ role: 'admin', staffType: null }, { staffType: 'owner' });
}
