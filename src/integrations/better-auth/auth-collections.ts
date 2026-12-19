import type { Db } from 'mongodb';

/** Better Auth owns these collections. Profiles and roles are in our own `users` collection. */
export const AUTH_COLLECTIONS = {
  users: 'authUsers',
  sessions: 'authSessions',
  accounts: 'authAccounts',
  verifications: 'authVerifications',
} as const;

/**
 * Better Auth creates some of these in the background. The server waits for this function instead,
 * so that no request arrives before emails are unique. Safe to run at every start.
 */
export async function createAuthIndexes(db: Db): Promise<void> {
  await Promise.all([
    db.collection(AUTH_COLLECTIONS.users).createIndex({ email: 1 }, { unique: true }),
    db.collection(AUTH_COLLECTIONS.sessions).createIndexes([
      { key: { token: 1 }, unique: true },
      { key: { userId: 1 } },
      // MongoDB removes expired records by itself.
      { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
    ]),
    db
      .collection(AUTH_COLLECTIONS.accounts)
      .createIndexes([
        { key: { providerId: 1, accountId: 1 }, unique: true },
        { key: { userId: 1 } },
      ]),
    db
      .collection(AUTH_COLLECTIONS.verifications)
      .createIndexes([
        { key: { identifier: 1 } },
        { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
      ]),
  ]);
}
