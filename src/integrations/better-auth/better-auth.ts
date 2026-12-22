import { mongodbAdapter } from '@better-auth/mongo-adapter';
import { hash, verify } from '@node-rs/argon2';
import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { fromNodeHeaders, toNodeHandler } from 'better-auth/node';
import type { RequestHandler } from 'express';
import { ObjectId, type MongoClient } from 'mongodb';
import type { Env } from '../../config/env.js';
import type { GoogleConfig } from '../../config/integration-schemas.js';
import type { Logger } from '../../config/logger.js';
import { passwordSchema } from '../../modules/auth/auth.schema.js';
import type { Identity, IdentityProvider } from '../../modules/auth/identity-provider.js';
import type { Email, EmailSender } from '../../modules/email/email-sender.js';
import { nameSchema } from '../../modules/users/user.schema.js';
import { AUTH_COLLECTIONS, createAuthIndexes } from './auth-collections.js';

const DAY_SECONDS = 24 * 60 * 60;

/** Google keys with a version that changes whenever they change. */
export interface VersionedGoogleConfig {
  config: GoogleConfig;
  version: string;
}

interface BetterAuthOptions {
  config: Pick<Env, 'BETTER_AUTH_SECRET' | 'CLIENT_URL'>;
  /** Read again for each request, because the administrator can change the keys. */
  getGoogle: () => Promise<VersionedGoogleConfig | null>;
  client: MongoClient;
  logger: Logger;
  /** Null when no email can be sent. Password reset and email changes are then unavailable. */
  getEmailSender: () => Promise<EmailSender | null>;
  /** Read for every email, because the administrator can change it. */
  getStoreName: () => Promise<string>;
}

/** The request field that contains a new password, per route. */
const NEW_PASSWORD_FIELDS: Record<string, string> = {
  '/sign-up/email': 'password',
  '/reset-password': 'newPassword',
  '/change-password': 'newPassword',
};

/** Without an email service, these routes would pretend that an email is on its way. */
const EMAIL_ROUTES = new Set([
  '/request-password-reset',
  '/change-email',
  '/send-verification-email',
]);

function assertValidInput(path: string, body: Record<string, unknown>): void {
  const passwordField = NEW_PASSWORD_FIELDS[path];
  if (passwordField) {
    // Better Auth checks only the length of a password. This adds our other rules.
    const password = passwordSchema.safeParse(body[passwordField]);
    if (!password.success) {
      const message = password.error.issues[0]?.message ?? 'Choose another password.';
      throw new APIError('BAD_REQUEST', { code: 'WEAK_PASSWORD', message });
    }
  }
  if (path === '/sign-up/email' && !nameSchema.safeParse(body.name).success) {
    throw new APIError('BAD_REQUEST', {
      code: 'INVALID_NAME',
      message: 'Enter a name with 2 to 80 characters.',
    });
  }
}

function createAuth(
  { config, client, logger, getEmailSender, getStoreName }: BetterAuthOptions,
  google: GoogleConfig | undefined,
) {
  /**
   * Does not wait for the email service. Otherwise the response time would reveal whether an
   * account exists, and a failure would break the request.
   */
  const sendInBackground = (
    to: string,
    createContent: (storeName: string) => Pick<Email, 'subject' | 'text'>,
  ): Promise<void> => {
    const send = async () => {
      const [emailSender, storeName] = await Promise.all([getEmailSender(), getStoreName()]);
      await emailSender?.send({ to, fromName: storeName, ...createContent(storeName) });
    };
    send().catch((error: unknown) => {
      logger.error({ err: error }, 'Email could not be sent');
    });
    return Promise.resolve();
  };

  return betterAuth({
    // The browser reaches the API through the address of the shop, so cookies are first-party.
    baseURL: config.CLIENT_URL,
    basePath: '/api/auth',
    secret: config.BETTER_AUTH_SECRET,
    trustedOrigins: [config.CLIENT_URL],
    database: mongodbAdapter(client.db(), { client }),

    user: {
      modelName: AUTH_COLLECTIONS.users,
      changeEmail: { enabled: true },
    },
    session: {
      modelName: AUTH_COLLECTIONS.sessions,
      expiresIn: 7 * DAY_SECONDS,
      updateAge: DAY_SECONDS,
    },
    verification: { modelName: AUTH_COLLECTIONS.verifications },
    account: { modelName: AUTH_COLLECTIONS.accounts, encryptOAuthTokens: true },

    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      password: {
        hash: (password) => hash(password),
        verify: ({ hash: storedHash, password }) => verify(storedHash, password),
      },
      sendResetPassword: ({ user, url }) =>
        sendInBackground(user.email, (storeName) => ({
          subject: `Reset your ${storeName} password`,
          text: `Open this link to choose a new password. It works for one hour.\n\n${url}\n\nIf you did not ask for this, you can ignore this email.`,
        })),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendVerificationEmail: ({ user, url }) =>
        sendInBackground(user.email, (storeName) => ({
          subject: `Confirm your email for ${storeName}`,
          text: `Open this link to confirm your email address.\n\n${url}\n\nIf you did not ask for this, you can ignore this email.`,
        })),
    },
    ...(google && {
      socialProviders: {
        google: {
          clientId: google.GOOGLE_CLIENT_ID,
          clientSecret: google.GOOGLE_CLIENT_SECRET,
          prompt: 'select_account',
        },
      },
    }),

    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        assertValidInput(ctx.path, (ctx.body ?? {}) as Record<string, unknown>);
        if (EMAIL_ROUTES.has(ctx.path) && !(await getEmailSender())) {
          throw new APIError('BAD_REQUEST', {
            code: 'EMAIL_UNAVAILABLE',
            message: 'The store cannot send emails at the moment. Please contact the store.',
          });
        }
      }),
    },
    // Names and pictures are changed through our own profile route.
    disabledPaths: ['/update-user'],
    // Express counts requests, because it knows the real client address.
    rateLimit: { enabled: false },
    advanced: { ipAddress: { disableIpTracking: true } },
    telemetry: { enabled: false },
    logger: {
      level: 'warn',
      // Further arguments may contain personal data, so only the message is kept.
      log: (level, message) => {
        logger[level](message);
      },
    },
  });
}

function toIdentity(user: {
  id: string;
  email: string;
  name: string;
  image?: string | null;
}): Identity {
  return { id: user.id, email: user.email, name: user.name, photoUrl: user.image };
}

function isEmailTaken(error: unknown): boolean {
  return error instanceof APIError && !!error.body?.code?.startsWith('USER_ALREADY_EXISTS');
}

type Auth = ReturnType<typeof createAuth>;
type NodeHandler = ReturnType<typeof toNodeHandler>;

export interface Authentication {
  identityProvider: IdentityProvider;
  /** Answers every request below /api/auth. */
  handler: RequestHandler;
}

export async function createAuthentication(options: BetterAuthOptions): Promise<Authentication> {
  const db = options.client.db();
  await createAuthIndexes(db);

  /**
   * Better Auth reads its sign-in providers once, so a change of the Google keys builds a new
   * instance. Sessions and accounts live in the database and stay valid.
   */
  let current: { version: string; auth: Auth; handle: NodeHandler } | undefined;
  const getCurrent = async () => {
    const google = await options.getGoogle();
    const version = google?.version ?? 'off';
    if (current?.version !== version) {
      const auth = createAuth(options, google?.config);
      current = { version, auth, handle: toNodeHandler(auth) };
    }
    return current;
  };
  const getAuth = async () => (await getCurrent()).auth;

  return {
    handler: (req, res, next) => {
      getCurrent()
        .then(({ handle }) => handle(req, res))
        .catch(next);
    },
    identityProvider: {
      async identify(headers) {
        const session = await (
          await getAuth()
        ).api.getSession({
          headers: fromNodeHeaders(headers),
          // Only the browser's own session request may extend the cookie.
          query: { disableRefresh: true },
        });
        return session && toIdentity(session.user);
      },

      async verifyPassword(headers, password) {
        try {
          const { status } = await (
            await getAuth()
          ).api.verifyPassword({
            headers: fromNodeHeaders(headers),
            body: { password },
          });
          return status;
        } catch (error) {
          if (error instanceof APIError) return false;
          throw error;
        }
      },

      async createIdentity(input) {
        try {
          const { user } = await (await getAuth()).api.signUpEmail({ body: input });
          return toIdentity(user);
        } catch (error) {
          if (isEmailTaken(error)) return null;
          throw error;
        }
      },

      async findByEmail(email) {
        const user = await db
          .collection<{ email: string; name: string }>(AUTH_COLLECTIONS.users)
          .findOne({ email: email.toLowerCase() });
        return user && { id: user._id.toString(), email: user.email, name: user.name };
      },

      async setPassword(identityId, password) {
        const { internalAdapter, password: hasher } = await (await getAuth()).$context;
        const hashed = await hasher.hash(password);
        const accounts = await internalAdapter.findAccounts(identityId);
        if (accounts.some(({ providerId }) => providerId === 'credential')) {
          await internalAdapter.updatePassword(identityId, hashed);
        } else {
          await internalAdapter.createAccount({
            userId: identityId,
            providerId: 'credential',
            accountId: identityId,
            password: hashed,
          });
        }
      },

      async endSessions(identityId) {
        await db
          .collection(AUTH_COLLECTIONS.sessions)
          .deleteMany({ userId: new ObjectId(identityId) });
      },
    },
  };
}
