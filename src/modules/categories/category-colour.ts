/**
 * The colour sets of the shop. The server knows only their names. Their colours are in the theme of
 * the client, where a test checks that text on them can be read.
 */
export const CATEGORY_COLOURS = [
  'mango',
  'tomato',
  'lagoon',
  'blueberry',
  'aubergine',
  'rose',
  'leaf',
  'lime',
  'orange',
  'cocoa',
] as const;
export type CategoryColour = (typeof CATEGORY_COLOURS)[number];

interface ColouredCategory {
  slug: string;
  colour: CategoryColour | null;
}

const HASH_FACTOR = 11;
const HASH_LIMIT = 100_003;

/** A category from the time before colours always gets the same one, through its web address. */
export function getCategoryColour({ slug, colour }: ColouredCategory): CategoryColour {
  if (colour) return colour;
  const hash = [...slug].reduce(
    (sum, letter) => (sum * HASH_FACTOR + (letter.codePointAt(0) ?? 0)) % HASH_LIMIT,
    0,
  );
  return CATEGORY_COLOURS[hash % CATEGORY_COLOURS.length] ?? 'mango';
}

/** The colour that the fewest categories have, for a new one. */
export function getLeastUsedColour(categories: ColouredCategory[]): CategoryColour {
  const used = categories.map(getCategoryColour);
  const countOf = (colour: CategoryColour) => used.filter((other) => other === colour).length;
  return CATEGORY_COLOURS.reduce((best, colour) =>
    countOf(colour) < countOf(best) ? colour : best,
  );
}
