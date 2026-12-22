import type { IdentityProvider, NewIdentity } from '../auth/identity-provider.js';
import type { UserDocument } from './user.model.js';
import { findOrCreateUser } from './user.service.js';

interface AdminSetupOptions {
  /** Must be requested explicitly: anyone may have registered the email address already. */
  promoteExisting: boolean;
  /** Gives an existing account the password of the input, and signs it out everywhere. */
  resetPassword?: boolean;
}

/** Creates an owner of the store. Only the server-side seed script calls this; no route does. */
export async function setUpAdmin(
  identityProvider: IdentityProvider,
  input: NewIdentity,
  { promoteExisting, resetPassword = false }: AdminSetupOptions,
): Promise<UserDocument> {
  const created = await identityProvider.createIdentity(input);

  if (!created && !promoteExisting) {
    throw new Error(
      'This email already has an account. Confirm that you own it, then run the script again with --promote-existing. Add --reset-password to give it the password of ADMIN_PASSWORD.',
    );
  }

  const identity = created ?? (await identityProvider.findByEmail(input.email));
  if (!identity) throw new Error('The authentication provider did not return the account.');
  if (!created && resetPassword) {
    await identityProvider.setPassword(identity.id, input.password);
    await identityProvider.endSessions(identity.id);
  }

  const user = await findOrCreateUser(identity);
  user.role = 'admin';
  user.staffType = 'owner';
  user.status = 'active';
  return user.save();
}
