import { createHash, randomBytes } from 'node:crypto';
import { AppError, notFound } from '../../shared/errors/app-error.js';
import { getSkip, type Page, type PageRequest } from '../../shared/http/pagination.js';
import { createCsv } from '../../shared/text/csv.js';
import { createSearchFilter } from '../../shared/text/search.js';
import { DHAKA_TIME_ZONE } from '../../shared/time/dhaka-time.js';
import type { EmailSender } from '../email/email-sender.js';
import { getStoreName } from '../settings/settings.service.js';
import {
  SubscriberModel,
  type SubscriberDocument,
  type SubscriberStatus,
} from './subscriber.model.js';

/** How long the link in the confirmation email works. */
const CONFIRM_LINK_HOURS = 48;
const MAX_EXPORTED = 50_000;

const createToken = () => randomBytes(32).toString('base64url');
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/**
 * Sends a confirmation link (double opt-in). The answer is the same for a new, a waiting and an
 * already confirmed address, so the form does not reveal who subscribed.
 */
export async function subscribe(
  email: string,
  emailSender: EmailSender,
  clientUrl: string,
): Promise<void> {
  const existing = await SubscriberModel.findOne({ email });
  if (existing?.status === 'confirmed') return;

  const confirmToken = createToken();
  const unsubscribeToken = createToken();
  await SubscriberModel.findOneAndUpdate(
    { email },
    {
      $set: {
        confirmTokenHash: hashToken(confirmToken),
        confirmTokenExpiresAt: new Date(Date.now() + CONFIRM_LINK_HOURS * 3_600_000),
        unsubscribeTokenHash: hashToken(unsubscribeToken),
      },
      $setOnInsert: { email, status: 'pending' },
    },
    { upsert: true },
  );

  const storeName = await getStoreName();
  await emailSender.send({
    to: email,
    fromName: storeName,
    subject: `Confirm the newsletter of ${storeName}`,
    text: [
      `Open this link to receive offers and news from ${storeName}. It works for ${CONFIRM_LINK_HOURS} hours.`,
      `${clientUrl}/newsletter?confirm=${confirmToken}`,
      'If you did not ask for this, ignore this email and nothing happens.',
      `To stop the newsletter at any time: ${clientUrl}/newsletter?unsubscribe=${unsubscribeToken}`,
    ].join('\n\n'),
  });
}

export async function confirmSubscription(token: string): Promise<void> {
  const subscriber = await SubscriberModel.findOneAndUpdate(
    {
      confirmTokenHash: hashToken(token),
      confirmTokenExpiresAt: { $gt: new Date() },
    },
    {
      $set: { status: 'confirmed', confirmedAt: new Date() },
      $unset: { confirmTokenHash: 1, confirmTokenExpiresAt: 1 },
    },
  );
  if (!subscriber) {
    throw new AppError(400, 'INVALID_TOKEN', 'This link is no longer valid. Sign up again.');
  }
}

/** Always succeeds, so an old link gives no hint whether the address is still on the list. */
export async function unsubscribe(token: string): Promise<void> {
  await SubscriberModel.deleteOne({ unsubscribeTokenHash: hashToken(token) });
}

export function toAdminSubscriber({
  id,
  email,
  status,
  confirmedAt,
  createdAt,
}: SubscriberDocument) {
  return { id, email, status, confirmedAt, createdAt };
}

interface SubscriberQuery extends PageRequest {
  search?: string;
  status?: SubscriberStatus;
}

function createFilter({ search, status }: Omit<SubscriberQuery, 'page' | 'limit'>) {
  return {
    ...createSearchFilter(search ?? '', ['email']),
    ...(status && { status }),
  };
}

export async function listSubscribers(query: SubscriberQuery): Promise<Page<unknown>> {
  const filter = createFilter(query);
  const [subscribers, totalItems] = await Promise.all([
    SubscriberModel.find(filter).sort({ createdAt: -1 }).skip(getSkip(query)).limit(query.limit),
    SubscriberModel.countDocuments(filter),
  ]);
  return { items: subscribers.map(toAdminSubscriber), totalItems };
}

export async function removeSubscriber(id: string): Promise<SubscriberDocument> {
  const subscriber = await SubscriberModel.findByIdAndDelete(id);
  if (!subscriber) throw notFound('This subscriber does not exist.');
  return subscriber;
}

const timeFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: DHAKA_TIME_ZONE,
  dateStyle: 'short',
  timeStyle: 'short',
});

/** Only confirmed addresses, which are the only ones that may receive a newsletter. */
export async function exportSubscribers(): Promise<{ csv: string; count: number }> {
  const subscribers = await SubscriberModel.find({ status: 'confirmed' })
    .sort({ confirmedAt: 1 })
    .limit(MAX_EXPORTED);
  const rows = subscribers.map(({ email, confirmedAt }) => [
    email,
    confirmedAt ? timeFormat.format(confirmedAt) : '',
  ]);
  return { csv: createCsv(['Email', 'Confirmed'], rows), count: rows.length };
}
