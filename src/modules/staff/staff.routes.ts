import { Router } from 'express';
import { sendData } from '../../shared/http/responses.js';
import { createRateLimiter } from '../../shared/middleware/rate-limit.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { confirmPassword } from '../auth/confirm-password.js';
import type { IdentityProvider } from '../auth/identity-provider.js';
import { STAFF_TYPE_DESCRIPTIONS, STAFF_TYPES } from './permissions.js';
import {
  toInvitation,
  type SentInvitation,
  type StaffInvitationService,
} from './staff-invitation.service.js';
import {
  acceptInvitationSchema,
  changeStaffSchema,
  checkInvitationSchema,
  confirmationSchema,
  inviteStaffSchema,
} from './staff.schema.js';
import { changeStaff, listStaff, toStaffMember } from './staff.service.js';

const toSentInvitation = ({ invitation, link, isEmailSent }: SentInvitation) => ({
  ...toInvitation(invitation),
  link,
  isEmailSent,
});

export function createAdminStaffRouter(
  invitations: StaffInvitationService,
  identityProvider: IdentityProvider,
): Router {
  const router = Router();
  const limitChanges = createRateLimiter({ windowMinutes: 15, limit: 30 });

  router.get('/', async (_req, res) => {
    const staff = await listStaff();
    sendData(res, {
      staff: staff.map(toStaffMember),
      staffTypes: STAFF_TYPES.map((value) => ({
        value,
        label: STAFF_TYPE_DESCRIPTIONS[value].label,
        description: STAFF_TYPE_DESCRIPTIONS[value].description,
      })),
    });
  });

  router.get('/invitations', async (_req, res) => {
    sendData(res, (await invitations.list()).map(toInvitation));
  });

  router.post('/invitations', limitChanges, async (req, res) => {
    const { email, staffType, password } = inviteStaffSchema.parse(req.body);
    await confirmPassword(identityProvider, req, password);
    const sent = await invitations.invite(email, staffType, getCurrentUser(req)._id);
    sendData(res, toSentInvitation(sent), 201);
  });

  router.post('/invitations/:id/resend', limitChanges, async (req, res) => {
    const id = parseIdParam(req);
    const { password } = confirmationSchema.parse(req.body);
    await confirmPassword(identityProvider, req, password);
    sendData(res, toSentInvitation(await invitations.renew(id, getCurrentUser(req)._id)));
  });

  // Takes access away, so it does not ask for the password.
  router.delete('/invitations/:id', async (req, res) => {
    await invitations.withdraw(parseIdParam(req), getCurrentUser(req)._id);
    res.status(204).end();
  });

  router.patch('/:id', limitChanges, async (req, res) => {
    const id = parseIdParam(req);
    const { password, ...change } = changeStaffSchema.parse(req.body);
    await confirmPassword(identityProvider, req, password);
    const person = await changeStaff(identityProvider, id, change, getCurrentUser(req)._id);
    sendData(res, toStaffMember(person));
  });

  return router;
}

/** For invited people, who have no account yet. The link is their only proof. */
export function createStaffInvitationsRouter(invitations: StaffInvitationService): Router {
  const router = Router();
  router.use(createRateLimiter({ windowMinutes: 15, limit: 20 }));

  router.post('/check', async (req, res) => {
    const { token } = checkInvitationSchema.parse(req.body);
    const { email, staffType } = await invitations.find(token);
    sendData(res, { email, staffTypeLabel: STAFF_TYPE_DESCRIPTIONS[staffType].label });
  });

  router.post('/accept', async (req, res) => {
    const { token, name, password } = acceptInvitationSchema.parse(req.body);
    const person = await invitations.accept(token, name, password);
    sendData(res, { email: person.email }, 201);
  });

  return router;
}
