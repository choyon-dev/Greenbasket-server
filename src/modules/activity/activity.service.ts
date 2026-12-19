import type { ClientSession, QueryFilter, Types } from 'mongoose';
import type { Logger } from '../../config/logger.js';
import { getSkip, type Page } from '../../shared/http/pagination.js';
import { UserModel } from '../users/user.model.js';
import {
  ACTIVITY_TITLES,
  ActivityModel,
  type Activity,
  type ActivityAction,
  type ActivityChange,
} from './activity.model.js';
import type { ActivityQuery } from './activity.schema.js';

interface ActivityEntry {
  actorId: Types.ObjectId;
  action: ActivityAction;
  target: string;
  changes?: ActivityChange[];
}

/** For changes that must not happen without a record, such as changes of access. */
export async function recordActivity(entry: ActivityEntry, session: ClientSession): Promise<void> {
  await new ActivityModel(entry).save({ session });
}

/**
 * For changes that are already saved. A failure is logged, because the change itself worked and
 * the person must not repeat it.
 */
export async function noteActivity(entry: ActivityEntry, logger: Logger): Promise<void> {
  try {
    await ActivityModel.create(entry);
  } catch (error) {
    logger.error({ err: error, action: entry.action }, 'Activity could not be recorded');
  }
}

export async function listActivities({
  actorId,
  from,
  to,
  ...request
}: ActivityQuery): Promise<Page<unknown>> {
  const filter: QueryFilter<Activity> = {
    ...(actorId && { actorId }),
    ...((from ?? to) && { createdAt: { ...(from && { $gte: from }), ...(to && { $lt: to }) } }),
  };
  const [activities, totalItems] = await Promise.all([
    ActivityModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(getSkip(request))
      .limit(request.limit),
    ActivityModel.countDocuments(filter),
  ]);
  const people = await UserModel.find({ _id: { $in: activities.map((entry) => entry.actorId) } });
  const names = new Map(people.map((person) => [person.id, person.name]));

  const items = activities.map(({ id, actorId: personId, action, target, changes, createdAt }) => ({
    id: id,
    actorName: names.get(personId.toString()) ?? null,
    title: ACTIVITY_TITLES[action],
    target,
    changes: changes.map((change) => ({
      label: change.label,
      from: change.from,
      to: change.to,
    })),
    createdAt,
  }));
  return { items, totalItems };
}
