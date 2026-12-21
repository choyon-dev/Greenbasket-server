import { invalidField } from '../../shared/errors/app-error.js';
import { CategoryModel, type CategoryDocument } from '../categories/category.model.js';
import {
  getVisibleCategories,
  loadCategoryTree,
  toPublicCategory,
  type CategoryTree,
} from '../categories/category.service.js';
import { getBranchIds, resolveColour } from '../categories/category-tree.js';
import { findVisibleProducts, listNewestProducts } from '../products/catalogue.service.js';
import { toPublicProduct } from '../products/product.mapper.js';
import { ProductModel } from '../products/product.model.js';
import { describeChosenProducts } from '../products/chosen-products.js';
import type { Aisle, HomeContentDocument } from './home-content.model.js';
import { MAX_AISLES, type UpdateHomeContentInput } from './home-content.schema.js';

/** Next to the large product. The shop page has the others. */
const PRODUCTS_PER_AISLE = 12;

type AisleInput = NonNullable<UpdateHomeContentInput['aisles']>;

async function findChosenProduct({ productId }: Aisle, branchIds: string[]) {
  if (!productId) return undefined;
  const [product] = await findVisibleProducts([productId.toString()]);
  // It may be sold out or stand in another category by now.
  return product && product.stock > 0 && branchIds.includes(product.categoryId.toString())
    ? product
    : undefined;
}

/** Everything that an aisle shows, or nothing when its category has no product in stock. */
async function fillAisle(category: CategoryDocument, tree: CategoryTree, aisle?: Aisle) {
  // An aisle shows the products of every category inside it too.
  const branchIds = getBranchIds(category.id, tree.nodes);
  const [chosen, inStock] = await Promise.all([
    aisle && findChosenProduct(aisle, branchIds),
    listNewestProducts(
      { categoryId: { $in: branchIds }, stock: { $gt: 0 } },
      PRODUCTS_PER_AISLE + 1,
    ),
  ]);
  // A picture without background looks best in the large size.
  const star = chosen ?? inStock.find(({ cutoutUrl }) => cutoutUrl !== null) ?? inStock[0];
  if (!star) return [];

  // Words about a certain product must not stand above another one.
  const words = aisle && (chosen || !aisle.productId) ? aisle : undefined;
  return {
    category: toPublicCategory(category, tree),
    heading: words?.heading || category.name,
    text: words?.text || category.description || '',
    star: toPublicProduct(star),
    products: inStock
      .filter(({ id }) => id !== star.id)
      .slice(0, PRODUCTS_PER_AISLE)
      .map(toPublicProduct),
  };
}

/** The aisles that the store arranged, or every category when none of them can be shown. */
export async function listAisles({ aisles }: HomeContentDocument) {
  const tree = await loadCategoryTree();
  const categories = getVisibleCategories(tree);
  const categoriesById = new Map(categories.map((category) => [category.id, category]));

  const arranged = await Promise.all(
    aisles.flatMap((aisle) => {
      const category = categoriesById.get(aisle.categoryId.toString());
      return category ? fillAisle(category, tree, aisle) : [];
    }),
  );
  if (arranged.flat().length > 0) return arranged.flat();

  // Without an arrangement, the top of the tree makes the aisles.
  const automatic = await Promise.all(
    categories
      .filter(({ parentId }) => parentId === null)
      .map((category) => fillAisle(category, tree)),
  );
  return automatic.flat().slice(0, MAX_AISLES);
}

/** The aisles for the editor, also those that visitors do not see now. */
export async function describeAisles({ aisles }: HomeContentDocument) {
  const [tree, products] = await Promise.all([
    loadCategoryTree(),
    describeChosenProducts(aisles.flatMap(({ productId }) => productId?.toString() ?? [])),
  ]);

  return aisles.flatMap(({ categoryId, productId, heading, text }) => {
    const category = tree.categories.find(({ _id }) => _id.equals(categoryId));
    const node = category && tree.byId.get(category.id);
    // A deleted category leaves the list with the next saving.
    if (!category || !node) return [];
    return {
      category: {
        id: category.id,
        name: category.name,
        colour: resolveColour(node, tree.byId),
        isActive: category.isActive,
      },
      product: products.find(({ id }) => id === productId?.toString()) ?? null,
      heading,
      text,
    };
  });
}

export async function checkAisles(aisles: AisleInput): Promise<void> {
  const categoryIds = aisles.map(({ categoryId }) => categoryId);
  if ((await CategoryModel.countDocuments({ _id: { $in: categoryIds } })) !== aisles.length) {
    throw invalidField('aisles', 'One of these categories does not exist.');
  }
  const withProduct = aisles.filter(({ productId }) => productId !== null);
  const { nodes } = await loadCategoryTree();
  const matches = await Promise.all(
    withProduct.map(({ productId, categoryId }) =>
      // A product of a category inside the aisle belongs to the aisle too.
      ProductModel.exists({ _id: productId, categoryId: { $in: getBranchIds(categoryId, nodes) } }),
    ),
  );
  if (matches.includes(null)) {
    throw invalidField(
      'aisles',
      'The large product must be in the category of its aisle, or in a category inside it.',
    );
  }
}
