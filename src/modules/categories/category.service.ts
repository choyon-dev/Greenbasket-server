import mongoose, { type ClientSession, type Types } from 'mongoose';
import { getNextPosition, savePositions } from '../../shared/database/positions.js';
import { conflict, invalidField, notFound } from '../../shared/errors/app-error.js';
import { generateSlug } from '../../shared/validation/common-schemas.js';
import { ProductModel } from '../products/product.model.js';
import { getLeastUsedColour } from './category-colour.js';
import { CategoryModel, type CategoryDocument } from './category.model.js';
import type { CreateCategoryInput, UpdateCategoryInput } from './category.schema.js';
import {
  checkParent,
  getBranchIds,
  getSlugPath,
  indexNodes,
  isVisible,
  resolveColour,
  type NodesById,
  type ParentProblem,
  type TreeNode,
} from './category-tree.js';

const CATEGORY_ORDER = { position: 1, name: 1 } as const;

const PARENT_PROBLEMS: Record<Exclude<ParentProblem, null>, string> = {
  itself: 'A category cannot be its own parent.',
  inside: 'A category cannot move into a category inside it.',
  too_deep: 'Categories go three levels deep at most.',
};

function toNode(category: CategoryDocument): TreeNode {
  return {
    id: category.id,
    slug: category.slug,
    parentId: category.parentId?.toString() ?? null,
    ancestorIds: category.ancestorIds.map(String),
    isActive: category.isActive,
    colour: category.colour,
  };
}

/** Every category and the tree they form. There are few, so they are read at once. */
export interface CategoryTree {
  categories: CategoryDocument[];
  nodes: TreeNode[];
  byId: NodesById;
}

export async function loadCategoryTree(session?: ClientSession): Promise<CategoryTree> {
  const categories = await CategoryModel.find({}, undefined, { session }).sort(CATEGORY_ORDER);
  const nodes = categories.map(toNode);
  return { categories, nodes, byId: indexNodes(nodes) };
}

/** The categories that shoppers see, in their order. */
export function getVisibleCategories({ categories, byId }: CategoryTree): CategoryDocument[] {
  return categories.filter((category) => {
    const node = byId.get(category.id);
    return node !== undefined && isVisible(node, byId);
  });
}

export async function listVisibleCategories(): Promise<CategoryDocument[]> {
  return getVisibleCategories(await loadCategoryTree());
}

/**
 * The visible categories that a list of products may come from: all of them, or one category with
 * everything inside it. A slug of a hidden or unknown category gives none.
 */
export async function findVisibleCategoryIds(slug?: string): Promise<Types.ObjectId[]> {
  const tree = await loadCategoryTree();
  const visible = getVisibleCategories(tree);
  if (slug === undefined) return visible.map(({ _id }) => _id);
  const root = visible.find((category) => category.slug === slug);
  if (!root) return [];
  const branch = new Set(getBranchIds(root.id, tree.nodes));
  return visible.filter(({ id }) => branch.has(id)).map(({ _id }) => _id);
}

function placeUnder(parent: CategoryDocument | null): Types.ObjectId[] {
  return parent ? [...parent.ancestorIds, parent._id] : [];
}

function findParent(
  id: string | null,
  parentId: string | null | undefined,
  tree: CategoryTree,
): CategoryDocument | null {
  if (!parentId) return null;
  const parent = tree.categories.find((category) => category.id === parentId);
  if (!parent) throw invalidField('parentId', 'This parent category does not exist.');
  const problem = checkParent(id, parentId, tree.nodes);
  if (problem) throw invalidField('parentId', PARENT_PROBLEMS[problem]);
  return parent;
}

/** Picks must be products of the category or of a category inside it. */
async function checkPicks(
  categoryId: string | null,
  pickIds: string[] | undefined,
  tree: CategoryTree,
): Promise<void> {
  if (!pickIds || pickIds.length === 0) return;
  const branch = categoryId ? getBranchIds(categoryId, tree.nodes) : [];
  const count = await ProductModel.countDocuments({
    _id: { $in: pickIds },
    categoryId: { $in: branch },
  });
  if (count !== pickIds.length) {
    throw invalidField('pickIds', 'Choose products of this category or of a category inside it.');
  }
}

export async function createCategory(input: CreateCategoryInput): Promise<CategoryDocument> {
  const tree = await loadCategoryTree();
  const parent = findParent(null, input.parentId, tree);
  await checkPicks(null, input.pickIds, tree);
  const slug = input.slug ?? generateSlug(input.name);
  const parentId = parent?._id ?? null;
  const position = await getNextPosition(CategoryModel, { parentId });
  // A new aisle gets the colour that the fewest aisles have; a shelf wears the colour of its aisle.
  const roots = tree.categories.filter((category) => category.parentId === null);
  const colour =
    input.colour !== undefined ? input.colour : parent ? null : getLeastUsedColour(roots);
  return CategoryModel.create({
    ...input,
    slug,
    parentId,
    ancestorIds: placeUnder(parent),
    position,
    colour,
  });
}

export function arrangeCategories(ids: string[], parentId: string | null): Promise<void> {
  return savePositions(CategoryModel, { parentId }, ids);
}

interface CategoryChange {
  before: CategoryDocument;
  after: CategoryDocument;
}

/**
 * The slug stays the same when the name changes, so existing links keep working. A category that
 * moves takes everything inside it along, in one transaction.
 */
export async function updateCategory(
  id: string,
  input: UpdateCategoryInput,
): Promise<CategoryChange> {
  return mongoose.connection.transaction(async (session) => {
    const tree = await loadCategoryTree(session);
    const before = tree.categories.find((category) => category.id === id);
    if (!before) throw notFound('This category does not exist.');
    await checkPicks(id, input.pickIds, tree);

    const isMoving =
      input.parentId !== undefined && input.parentId !== (before.parentId?.toString() ?? null);
    const change: Record<string, unknown> = { ...input };
    if (isMoving) {
      const parent = findParent(id, input.parentId, tree);
      const ancestorIds = placeUnder(parent);
      const parentId = parent?._id ?? null;
      change.parentId = parentId;
      change.ancestorIds = ancestorIds;
      change.position = await getNextPosition(CategoryModel, { parentId });
      // Everything inside keeps its place in the branch, below the new ancestors.
      for (const inside of tree.categories.filter(({ ancestorIds: above }) =>
        above.some((ancestor) => ancestor.equals(before._id)),
      )) {
        const below = inside.ancestorIds.slice(
          inside.ancestorIds.findIndex((ancestor) => ancestor.equals(before._id)),
        );
        await CategoryModel.updateOne(
          { _id: inside._id },
          { $set: { ancestorIds: [...ancestorIds, ...below] } },
          { session },
        );
      }
    }

    const after = await CategoryModel.findByIdAndUpdate(
      id,
      { $set: change },
      { returnDocument: 'after', runValidators: true, session },
    );
    if (!after) throw notFound('This category does not exist.');
    return { before, after };
  });
}

export async function deleteCategory(id: string): Promise<CategoryDocument> {
  if (await CategoryModel.exists({ parentId: id })) {
    throw conflict(
      'Other categories are inside this one. Move or delete them first.',
      'CATEGORY_HAS_CHILDREN',
    );
  }
  if (await ProductModel.exists({ categoryId: id })) {
    throw conflict(
      'Products still use this category. Move them to another category first.',
      'CATEGORY_IN_USE',
    );
  }

  const deleted = await CategoryModel.findByIdAndDelete(id);
  if (!deleted) throw notFound('This category does not exist.');
  return deleted;
}

/** What every page of the shop knows about a category. */
export function toPublicCategory(category: CategoryDocument, { byId }: CategoryTree) {
  const node = byId.get(category.id) ?? toNode(category);
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    parentId: node.parentId,
    /** The web address below /shop, such as `rice-grains/rice`. */
    path: getSlugPath(node, byId).join('/'),
    description: category.description,
    imageUrl: category.imageUrl,
    colour: resolveColour(node, byId),
  };
}

export function toAdminCategory(category: CategoryDocument, tree: CategoryTree) {
  return {
    ...toPublicCategory(category, tree),
    /** Null when the category wears the colour of its parent. */
    ownColour: category.colour,
    depth: category.ancestorIds.length + 1,
    isActive: category.isActive,
    headline: category.headline,
    about: category.about,
    pickIds: category.pickIds.map(String),
    seoTitle: category.seoTitle,
    seoDescription: category.seoDescription,
  };
}
