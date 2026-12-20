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
  colour: CategoryColour | null;
  position: number | null;
}

/** A category without a chosen colour gets one through its place, so that neighbours differ. */
export function getCategoryColour({ colour, position }: ColouredCategory): CategoryColour {
  return colour ?? CATEGORY_COLOURS[(position ?? 0) % CATEGORY_COLOURS.length] ?? 'mango';
}
