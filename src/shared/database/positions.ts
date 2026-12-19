import mongoose, { type Model, type QueryFilter } from 'mongoose';
import { conflict } from '../errors/app-error.js';

interface Positioned {
  /** Null until somebody arranges the list for the first time. */
  position: number | null;
}

/**
 * Saves the order of a whole list. A list that misses a record or contains a removed one is out of
 * date and is refused, so two people who arrange it at once never leave a mixture.
 */
export function savePositions<T extends Positioned>(
  model: Model<T>,
  filter: QueryFilter<T>,
  ids: string[],
): Promise<void> {
  return mongoose.connection.transaction(async (session) => {
    const existing = await model.find(filter, undefined, { session }).select('_id');
    const existingIds = new Set(existing.map(({ _id }) => String(_id)));
    const isComplete = ids.length === existingIds.size && ids.every((id) => existingIds.has(id));
    if (!isComplete) {
      throw conflict('The list has changed in the meantime. Please load it again.', 'LIST_CHANGED');
    }
    for (const [index, id] of ids.entries()) {
      await model.updateOne(
        { _id: id } as QueryFilter<T>,
        { $set: { position: index + 1 } },
        { session },
      );
    }
  });
}

/** The place after the last one, or null while the list has no own order. */
export async function getNextPosition<T extends Positioned>(
  model: Model<T>,
  filter: QueryFilter<T>,
): Promise<number | null> {
  const last = await model.findOne(filter).sort({ position: -1 });
  return last?.position ? last.position + 1 : null;
}
