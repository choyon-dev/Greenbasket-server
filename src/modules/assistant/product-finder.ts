import { extractSearchTerms } from './search-terms.js';

/** The part of a product that the search needs. */
export interface SearchableProduct {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  categoryName: string;
  stock: number;
}

const MAX_PRODUCTS = 20;
const MAX_MATCHES = 12;
const WEIGHTS = { name: 4, categoryName: 2, description: 1 } as const;

/** True when a word of the text starts with the term, so "tea" does not match "steak". */
function hasWord(text: string, term: string): boolean {
  return (text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []).some((word) => word.startsWith(term));
}

function getScore(product: SearchableProduct, terms: string[]): number {
  const fields = Object.entries(WEIGHTS) as [keyof typeof WEIGHTS, number][];
  return terms.reduce((score, term) => {
    const weights = fields.filter(([field]) => hasWord(product[field], term));
    return score + Math.max(0, ...weights.map(([, weight]) => weight));
  }, 0);
}

/** Takes one product of each category in turn, so that a small selection is still varied. */
function mixCategories(products: SearchableProduct[]): SearchableProduct[] {
  const groups = Map.groupBy(products, ({ categoryId }) => categoryId);
  const longest = Math.max(0, ...[...groups.values()].map((group) => group.length));
  return Array.from({ length: longest }).flatMap((_, index) =>
    [...groups.values()].flatMap((group) => group[index] ?? []),
  );
}

export interface ProductSelection {
  /** Products that fit the question, best first. May be sold out. */
  matches: SearchableProduct[];
  /** Other products in stock, for alternatives and shopping lists. */
  others: SearchableProduct[];
}

/** Chooses the few products that the assistant may talk about. */
export function selectProducts(question: string, products: SearchableProduct[]): ProductSelection {
  const terms = extractSearchTerms(question);
  const matches = products
    .map((product) => ({ product, score: getScore(product, terms) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_MATCHES)
    .map(({ product }) => product);

  const matchedIds = new Set(matches.map(({ id }) => id));
  const matchedCategories = new Set(matches.map(({ categoryId }) => categoryId));
  const inStock = products.filter(({ id, stock }) => stock > 0 && !matchedIds.has(id));

  // Products of the same category come first, because they are the likely alternatives.
  const others = [
    ...mixCategories(inStock.filter(({ categoryId }) => matchedCategories.has(categoryId))),
    ...mixCategories(inStock.filter(({ categoryId }) => !matchedCategories.has(categoryId))),
  ].slice(0, MAX_PRODUCTS - matches.length);

  return { matches, others };
}
