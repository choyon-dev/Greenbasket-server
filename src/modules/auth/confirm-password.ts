import type { Request } from 'express';
import { AppError } from '../../shared/errors/app-error.js';
import type { IdentityProvider } from './identity-provider.js';

/**
 * Asks for the password again before a sensitive change, so that an unattended or stolen session
 * is not enough.
 */
export async function confirmPassword(
  identityProvider: IdentityProvider,
  req: Request,
  password: string,
): Promise<void> {
  if (await identityProvider.verifyPassword(req.headers, password)) return;
  throw new AppError(403, 'WRONG_PASSWORD', 'Your password is not correct.', [
    { field: 'password', message: 'Your password is not correct.' },
  ]);
}
