import { getCategoryColour, type CategoryColour } from './category-colour.js';

/** Three levels: an aisle, a shelf in it, and a part of the shelf. */
export const MAX_CATEGORY_DEPTH = 3;

/** What the rules of the tree need to know about a category. */
export interface TreeNode {
  id: string;
  slug: string;
  parentId: string | null;
  ancestorIds: string[];
  isActive: boolean;
  colour: CategoryColour | null;
}

export type NodesById = Map<string, TreeNode>;

export const indexNodes = (nodes: TreeNode[]): NodesById =>
  new Map(nodes.map((node) => [node.id, node]));

/** Shoppers see a category only while it and every category above it are switched on. */
export function isVisible(node: TreeNode, byId: NodesById): boolean {
  return node.isActive && node.ancestorIds.every((id) => byId.get(id)?.isActive === true);
}

/** The category and everything inside it. */
export function getBranchIds(rootId: string, nodes: TreeNode[]): string[] {
  return nodes
    .filter(({ id, ancestorIds }) => id === rootId || ancestorIds.includes(rootId))
    .map(({ id }) => id);
}

/** Levels from this category down to its deepest descendant: 1 without children. */
export function getBranchHeight(rootId: string, nodes: TreeNode[]): number {
  const root = nodes.find(({ id }) => id === rootId);
  if (!root) return 0;
  const deepest = nodes
    .filter(({ ancestorIds }) => ancestorIds.includes(rootId))
    .reduce(
      (depth, { ancestorIds }) => Math.max(depth, ancestorIds.length),
      root.ancestorIds.length,
    );
  return deepest - root.ancestorIds.length + 1;
}

/** Without its own colour, a category wears the colour of the nearest category above it. */
export function resolveColour(node: TreeNode, byId: NodesById): CategoryColour {
  if (node.colour) return node.colour;
  const parent = node.parentId ? byId.get(node.parentId) : undefined;
  return parent ? resolveColour(parent, byId) : getCategoryColour(node);
}

/** The slugs from the top of the tree down to this category, which make its web address. */
export function getSlugPath(node: TreeNode, byId: NodesById): string[] {
  return [...node.ancestorIds.map((id) => byId.get(id)?.slug ?? ''), node.slug].filter(Boolean);
}

export type ParentProblem = 'itself' | 'inside' | 'too_deep' | null;

/**
 * Whether `parentId` can hold the category `id` with everything inside it. A category that is new
 * has no branch yet, so its height is 1.
 */
export function checkParent(id: string | null, parentId: string, nodes: TreeNode[]): ParentProblem {
  if (id === parentId) return 'itself';
  const parent = nodes.find((node) => node.id === parentId);
  if (id && parent?.ancestorIds.includes(id)) return 'inside';
  const parentDepth = (parent?.ancestorIds.length ?? 0) + 1;
  const height = id ? getBranchHeight(id, nodes) : 1;
  return parentDepth + height > MAX_CATEGORY_DEPTH ? 'too_deep' : null;
}
