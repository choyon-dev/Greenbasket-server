import { Router } from 'express';
import { conflict } from '../../shared/errors/app-error.js';
import { sendData } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { findOrCreateUser, toProfile } from '../users/user.service.js';
import { registerSchema } from './auth.schema.js';
import type { IdentityProvider } from './identity-provider.js';

export function createAuthRouter(identityProvider: IdentityProvider): Router {
  const router = Router();

  router.post(
    '/register',
    createRateLimiter({ windowMinutes: 15, limit: 10 }),
    async (req, res) => {
      const input = registerSchema.parse(req.body);

      const identity = await identityProvider.createIdentity(input);
      if (!identity) {
        throw conflict(
          'We could not create this account. If you already have one, sign in or reset your password.',
          'REGISTRATION_FAILED',
        );
      }

      const user = await findOrCreateUser(identity);
      sendData(res, toProfile(user), 201);
    },
  );

  return router;
}
