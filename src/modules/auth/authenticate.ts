import type { Request, RequestHandler } from 'express';
import { AppError, forbidden, unauthorized } from '../../shared/errors/app-error.js';
import type { UserDocument, UserRole } from '../users/user.model.js';
import { findOrCreateUser } from '../users/user.service.js';
import type { IdentityProvider } from './identity-provider.js';

declare module 'express-serve-static-core' {
  interface Request {
    user?: UserDocument;
  }
}

/**
 * Checks the session, then loads the profile from our database. Role and status are read on
 * every request, so a deactivated account loses access immediately.
 */
export function createAuthenticate(identityProvider: IdentityProvider): RequestHandler {
  return async (req, _res, next) => {
    const identity = await identityProvider.identify(req.headers);
    if (!identity) throw unauthorized();

    const user = await findOrCreateUser(identity);
    if (user.status !== 'active') {
      throw new AppError(403, 'ACCOUNT_INACTIVE', 'This account is inactive. Contact support.');
    }

    req.user = user;
    next();
  };
}

/** Use after `authenticate`. */
export function requireRole(role: UserRole): RequestHandler {
  return (req, _res, next) => {
    if (getCurrentUser(req).role !== role) throw forbidden();
    next();
  };
}

export function getCurrentUser(req: Request): UserDocument {
  if (!req.user) throw unauthorized();
  return req.user;
}
