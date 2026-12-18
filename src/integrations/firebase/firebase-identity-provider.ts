import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth, type UserRecord } from 'firebase-admin/auth';
import type { Env } from '../../config/env.js';
import type { Identity, IdentityProvider } from '../../modules/auth/identity-provider.js';

type FirebaseConfig = Pick<
  Env,
  'FIREBASE_PROJECT_ID' | 'FIREBASE_CLIENT_EMAIL' | 'FIREBASE_PRIVATE_KEY'
>;

/** Failures caused by the token itself. Anything else, such as a network fault, is a server error. */
const INVALID_TOKEN_CODES = new Set([
  'auth/argument-error',
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/invalid-id-token',
]);

function hasErrorCode(error: unknown, codes: ReadonlySet<string>): boolean {
  return (
    error instanceof Error &&
    'code' in error &&
    typeof error.code === 'string' &&
    codes.has(error.code)
  );
}

function toIdentity(user: UserRecord): Identity | null {
  if (!user.email) return null;
  return { uid: user.uid, email: user.email, name: user.displayName, photoUrl: user.photoURL };
}

export function createFirebaseIdentityProvider(config: FirebaseConfig): IdentityProvider {
  const app = initializeApp({
    credential: cert({
      projectId: config.FIREBASE_PROJECT_ID,
      clientEmail: config.FIREBASE_CLIENT_EMAIL,
      privateKey: config.FIREBASE_PRIVATE_KEY,
    }),
  });
  const auth = getAuth(app);

  return {
    async verifyToken(token) {
      try {
        const claims = await auth.verifyIdToken(token);
        if (!claims.email) return null;
        return {
          uid: claims.uid,
          email: claims.email,
          name: typeof claims.name === 'string' ? claims.name : undefined,
          photoUrl: claims.picture,
        };
      } catch (error) {
        if (hasErrorCode(error, INVALID_TOKEN_CODES)) return null;
        throw error;
      }
    },

    async createIdentity({ name, email, password }) {
      try {
        return toIdentity(await auth.createUser({ displayName: name, email, password }));
      } catch (error) {
        if (hasErrorCode(error, new Set(['auth/email-already-exists']))) return null;
        throw error;
      }
    },

    async findByEmail(email) {
      try {
        return toIdentity(await auth.getUserByEmail(email));
      } catch (error) {
        if (hasErrorCode(error, new Set(['auth/user-not-found']))) return null;
        throw error;
      }
    },
  };
}
