import type { IdentityProvider, NewIdentity } from '../auth/identity-provider.js';
import type { UserDocument } from './user.model.js';
import { findOrCreateUser } from './user.service.js';

interface AdminSetupOptions {
  /** Must be requested explicitly: anyone may have registered the email address already. */
  promoteExisting: boolean;
}

/** Creates an owner of the store. Only the server-side seed script calls this; no route does. */
export async function setUpAdmin(
  identityProvider: IdentityProvider,
  input: NewIdentity,
  { promoteExisting }: AdminSetupOptions,
): Promise<UserDocument> {
  const created = await identityProvider.createIdentity(input);

  if (!created && !promoteExisting) {
    throw new Error(
      'This email already has an account. Confirm that you own it, then run the script again with --promote-existing.',
    );
  }

  const identity = created ?? (await identityProvider.findByEmail(input.email));
  if (!identity) throw new Error('The authentication provider did not return the account.');

  const user = await findOrCreateUser(identity);
  user.role = 'admin';
  user.staffType = 'owner';
  user.status = 'active';
  return user.save();
}
