/** What the authentication provider has verified about a person. It never includes a role. */
export interface Identity {
  uid: string;
  email: string;
  name?: string;
  photoUrl?: string;
}

export interface NewIdentity {
  name: string;
  email: string;
  password: string;
}

/** Boundary around the authentication service, so business code and tests do not depend on Firebase. */
export interface IdentityProvider {
  /** Returns null when the token is missing required claims, invalid or expired. */
  verifyToken(token: string): Promise<Identity | null>;
  /** Returns null when the email is already registered. */
  createIdentity(input: NewIdentity): Promise<Identity | null>;
  findByEmail(email: string): Promise<Identity | null>;
}
