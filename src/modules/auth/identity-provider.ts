import type { IncomingHttpHeaders } from 'node:http';

/** What the authentication system knows about a person. It never includes a role. */
export interface Identity {
  id: string;
  email: string;
  name?: string;
  photoUrl?: string | null;
}

export interface NewIdentity {
  name: string;
  email: string;
  password: string;
}

/** Boundary around authentication, so business code and tests do not depend on Better Auth. */
export interface IdentityProvider {
  /** Returns null when the request has no valid session. */
  identify(headers: IncomingHttpHeaders): Promise<Identity | null>;
  /** Checks the password of the person who sends the request. */
  verifyPassword(headers: IncomingHttpHeaders, password: string): Promise<boolean>;
  /** Returns null when the email is already registered. */
  createIdentity(input: NewIdentity): Promise<Identity | null>;
  findByEmail(email: string): Promise<Identity | null>;
  /** Sets the password of an account, also one that signs in only with Google. */
  setPassword(identityId: string, password: string): Promise<void>;
  /** Signs the person out on every device. */
  endSessions(identityId: string): Promise<void>;
}
