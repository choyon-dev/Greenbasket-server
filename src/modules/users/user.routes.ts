import { Router, type RequestHandler } from 'express';
import { sendData } from '../../shared/http/responses.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { updateProfileSchema } from './user.schema.js';
import { toProfile, updateProfile } from './user.service.js';

export function createProfileRouter(authenticate: RequestHandler): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/', (req, res) => {
    sendData(res, toProfile(getCurrentUser(req)));
  });

  router.patch('/', async (req, res) => {
    const input = updateProfileSchema.parse(req.body);
    const user = await updateProfile(getCurrentUser(req), input);
    sendData(res, toProfile(user));
  });

  return router;
}
