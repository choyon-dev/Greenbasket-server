import { notFound } from '../../shared/errors/app-error.js';
import { findVisibleProducts } from '../products/catalogue.service.js';
import { toPublicProduct } from '../products/product.mapper.js';
import {
  getVisibleCategories,
  loadCategoryTree,
  toPublicCategory,
  type CategoryTree,
} from './category.service.js';
import { getBranchIds } from './category-tree.js';

const GONE = 'This category is no longer in the shop.';

/**
 * The page of a category, found by its web address. The last slug decides, because slugs are unique
 * in the shop: an old address after a move still finds it, and `path` then gives the right one.
 */
export async function getCategoryPage(slugs: string[]) {
  const tree: CategoryTree = await loadCategoryTree();
  const visible = getVisibleCategories(tree);
  const category = visible.find(({ slug }) => slug === slugs.at(-1));
  if (!category) throw notFound(GONE);

  const branch = new Set(getBranchIds(category.id, tree.nodes));
  const picks = (await findVisibleProducts(category.pickIds.map(String))).filter(({ categoryId }) =>
    branch.has(categoryId.toString()),
  );
  const describe = (one: (typeof visible)[number]) => toPublicCategory(one, tree);

  return {
    category: {
      ...describe(category),
      headline: category.headline,
      about: category.about,
      seoTitle: category.seoTitle,
      seoDescription: category.seoDescription,
    },
    /** From the top of the tree down to the parent. */
    ancestors: category.ancestorIds.flatMap((id) => {
      const ancestor = visible.find(({ _id }) => _id.equals(id));
      return ancestor ? [describe(ancestor)] : [];
    }),
    children: visible.filter(({ parentId }) => parentId?.equals(category._id)).map(describe),
    picks: picks.map(toPublicProduct),
  };
}
