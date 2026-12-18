import type { QueryFilter } from 'mongoose';

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Matches documents in which every word appears in at least one of the fields.
 * Words are escaped, so characters such as `.*` are searched for literally.
 */
export function createSearchFilter<T>(
  search: string,
  fields: (keyof T & string)[],
): QueryFilter<T> {
  const words = search.split(/\s+/).filter(Boolean);
  if (words.length === 0) return {};

  return {
    $and: words.map((word) => {
      const pattern = new RegExp(escapeRegExp(word), 'i');
      return { $or: fields.map((field) => ({ [field]: pattern })) };
    }),
  };
}
