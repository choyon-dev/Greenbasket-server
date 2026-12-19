import type { ActivityChange } from './activity.model.js';

/** How a field appears in the log. Without `format`, only its name is recorded. */
export interface LoggedField {
  label: string;
  format?: (value: unknown) => string;
}

const MAX_TEXT_LENGTH = 100;
const EMPTY = 'empty';

export const asText = (value: unknown): string => {
  if ((typeof value !== 'string' && typeof value !== 'number') || value === '') return EMPTY;
  const text = String(value);
  return text.length > MAX_TEXT_LENGTH ? `${text.slice(0, MAX_TEXT_LENGTH)}…` : text;
};

export const asYesNo = (value: unknown): string => (value ? 'yes' : 'no');

export const asTaka = (value: unknown): string =>
  typeof value === 'number' ? `৳${value / 100}` : EMPTY;

/** Compares two versions of a record and describes the fields that are different. */
export function describeChanges<Values extends object>(
  before: Values,
  after: Values,
  fields: Partial<Record<keyof Values, LoggedField>>,
): ActivityChange[] {
  return (Object.entries(fields) as [keyof Values, LoggedField][]).flatMap(
    ([name, { label, format }]) => {
      if (JSON.stringify(before[name]) === JSON.stringify(after[name])) return [];
      return {
        label,
        from: format ? format(before[name]) : null,
        to: format ? format(after[name]) : null,
      };
    },
  );
}
