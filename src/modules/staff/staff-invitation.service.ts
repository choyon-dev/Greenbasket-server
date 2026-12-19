import { createHash, randomBytes } from 'node:crypto';
import mongoose, { type Types } from 'mongoose';
import type { Logger } from '../../config/logger.js';
import { AppError, conflict, notFound } from '../../shared/errors/app-error.js';
import { recordActivity } from '../activity/activity.service.js';
import type { IdentityProvider } from '../auth/identity-provider.js';
import type { Services } from '../integrations/services.js';
import { getStoreName } from '../settings/settings.service.js';
import { UserModel, type UserDocument } from '../users/user.model.js';
import { STAFF_TYPE_DESCRIPTIONS, type StaffType } from './permissions.js';
import { StaffInvitationModel, type StaffInvitationDocument } from './staff-invitation.model.js';

const VALID_HOURS = 72;
const TOKEN_BYTES = 32;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function createToken() {
  const token = randomBytes(TOKEN_BYTES).toString('base64url');
  const expiresAt = new Date(Date.now() + VALID_HOURS * 60 * 60 * 1000);
  return { token, tokenHash: hashToken(token), expiresAt };
}

interface InvitationServiceOptions {
  identityProvider: IdentityProvider;
  services: Services;
  logger: Logger;
  clientUrl: string;
}

export interface SentInvitation {
  invitation: StaffInvitationDocument;
  /** Shown to the owner once. It cannot be read again later. */
  link: string;
  isEmailSent: boolean;
}

/** Staff cannot register by themselves. An owner invites them with a link that works once. */
export class StaffInvitationService {
  constructor(private readonly options: InvitationServiceOptions) {}

  list(): Promise<StaffInvitationDocument[]> {
    return StaffInvitationModel.find({ expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 });
  }

  async invite(
    email: string,
    staffType: StaffType,
    actorId: Types.ObjectId,
  ): Promise<SentInvitation> {
    await this.assertNewEmail(email);
    const { token, tokenHash, expiresAt } = createToken();

    const invitation = await mongoose.connection.transaction(async (session) => {
      // An invitation that has ended may still be there for a moment.
      await StaffInvitationModel.deleteOne({ email, expiresAt: { $lte: new Date() } }, { session });
      if (await StaffInvitationModel.exists({ email }).session(session)) {
        throw conflict(
          'This person is already invited. Send a new link instead.',
          'ALREADY_INVITED',
        );
      }
      const created = await new StaffInvitationModel({
        email,
        staffType,
        tokenHash,
        expiresAt,
        invitedBy: actorId,
      }).save({ session });
      await recordActivity(
        {
          actorId,
          action: 'staff.invited',
          target: email,
          changes: [{ label: 'Access', from: null, to: STAFF_TYPE_DESCRIPTIONS[staffType].label }],
        },
        session,
      );
      return created;
    });
    return this.send(invitation, token);
  }

  /** Makes a new link. The old one stops working. */
  async renew(id: string, actorId: Types.ObjectId): Promise<SentInvitation> {
    const { token, tokenHash, expiresAt } = createToken();
    const invitation = await mongoose.connection.transaction(async (session) => {
      const renewed = await StaffInvitationModel.findByIdAndUpdate(
        id,
        { tokenHash, expiresAt },
        { returnDocument: 'after', session },
      );
      if (!renewed) throw notFound('This invitation does not exist any more.');
      await recordActivity(
        { actorId, action: 'staff.invitationRenewed', target: renewed.email },
        session,
      );
      return renewed;
    });
    return this.send(invitation, token);
  }

  withdraw(id: string, actorId: Types.ObjectId): Promise<void> {
    return mongoose.connection.transaction(async (session) => {
      const invitation = await StaffInvitationModel.findByIdAndDelete(id, { session });
      if (!invitation) throw notFound('This invitation does not exist any more.');
      await recordActivity(
        { actorId, action: 'staff.invitationWithdrawn', target: invitation.email },
        session,
      );
    });
  }

  /** What the invited person sees before accepting. */
  async find(token: string): Promise<StaffInvitationDocument> {
    const invitation = await StaffInvitationModel.findOne({
      tokenHash: hashToken(token),
      expiresAt: { $gt: new Date() },
    });
    if (!invitation) throw invalidLink();
    return invitation;
  }

  /** Creates the account. Email and access come from the invitation, never from the request. */
  async accept(token: string, name: string, password: string): Promise<UserDocument> {
    const { identityProvider, logger } = this.options;
    const { email } = await this.find(token);
    await this.assertNewEmail(email);

    // Taking the invitation out first makes sure that a link creates only one account.
    const invitation = await StaffInvitationModel.findOneAndDelete({
      tokenHash: hashToken(token),
      expiresAt: { $gt: new Date() },
    });
    if (!invitation) throw invalidLink();

    try {
      const identity = await identityProvider.createIdentity({ name, email, password });
      if (!identity) throw emailInUse();
      return await this.createStaffMember(identity.id, name, invitation);
    } catch (error) {
      // Gives the person another try, for example when the database was not reachable.
      await StaffInvitationModel.create(invitation.toObject()).catch((restoreError: unknown) => {
        logger.error({ err: restoreError }, 'Invitation could not be restored');
      });
      throw error;
    }
  }

  private createStaffMember(
    authId: string,
    name: string,
    { email, staffType }: StaffInvitationDocument,
  ): Promise<UserDocument> {
    return mongoose.connection.transaction(async (session) => {
      const person = await new UserModel({
        authId,
        name,
        email,
        role: 'admin',
        staffType,
      }).save({ session });
      await recordActivity(
        {
          actorId: person._id,
          action: 'staff.joined',
          target: name,
          changes: [{ label: 'Access', from: null, to: STAFF_TYPE_DESCRIPTIONS[staffType].label }],
        },
        session,
      );
      return person;
    });
  }

  /** Customers and staff are kept apart, so an existing account cannot become a staff account. */
  private async assertNewEmail(email: string): Promise<void> {
    const isUsed =
      (await UserModel.exists({ email })) ??
      (await this.options.identityProvider.findByEmail(email));
    if (isUsed) throw emailInUse();
  }

  private async send(invitation: StaffInvitationDocument, token: string): Promise<SentInvitation> {
    const { services, logger, clientUrl } = this.options;
    // Browsers do not send the part after # to any server, so it does not appear in logs.
    const link = `${clientUrl}/staff-invitation#${token}`;
    const [sender, storeName] = await Promise.all([services.getEmailSender(), getStoreName()]);
    if (!sender || sender.isSimulated) return { invitation, link, isEmailSent: false };

    const { label } = STAFF_TYPE_DESCRIPTIONS[invitation.staffType];
    try {
      await sender.send({
        to: invitation.email,
        fromName: storeName,
        subject: `Work with ${storeName}`,
        text: `You are invited to the staff of ${storeName} as ${label}.\n\nOpen this link to create your account. It works once and for ${VALID_HOURS} hours.\n\n${link}\n\nIf you do not know this store, you can ignore this email.`,
      });
      return { invitation, link, isEmailSent: true };
    } catch (error) {
      logger.error({ err: error }, 'Invitation email could not be sent');
      return { invitation, link, isEmailSent: false };
    }
  }
}

function invalidLink(): AppError {
  return new AppError(
    410,
    'INVITATION_INVALID',
    'This invitation is not valid any more. Ask the owner of the store for a new one.',
  );
}

function emailInUse(): AppError {
  return conflict(
    'This email already has an account. Use another email for staff.',
    'EMAIL_IN_USE',
  );
}

export function toInvitation(invitation: StaffInvitationDocument) {
  return {
    id: invitation.id,
    email: invitation.email,
    staffType: invitation.staffType,
    expiresAt: invitation.expiresAt,
  };
}
