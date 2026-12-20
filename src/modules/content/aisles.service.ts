import { invalidField } from '../../shared/errors/app-error.js';
import { getCategoryColour } from '../categories/category-colour.js';
import { CategoryModel, type CategoryDocument } from '../categories/category.model.js';
import { listActiveCategories, toPublicCategory } from '../categories/category.service.js';
import { findVisibleProducts, listNewestProducts } from '../products/catalogue.service.js';
import { toPublicProduct } from '../products/product.mapper.js';
import { ProductModel } from '../products/product.model.js';
import { describeChosenProducts } from './chosen-products.js';
import type { Aisle, HomeContentDocument } from './home-content.model.js';
import { MAX_AISLES, type UpdateHomeContentInput } from './home-content.schema.js';

/** Next to the large product. The shop page has the others. */
const PRODUCTS_PER_AISLE = 12;

type AisleInput = NonNullable<UpdateHomeContentInput['aisles']>;

async function findChosenProduct({ productId, categoryId }: Aisle) {
  if (!productId) return undefined;
  const [product] = await findVisibleProducts([productId.toString()]);
  // It may be sold out or stand in another category by now.
  return product && product.stock > 0 && product.categoryId.equals(categoryId)
    ? product
    : undefined;
}

/** Everything that an aisle shows, or nothing when its category has no product in stock. */
async function fillAisle(category: CategoryDocument, aisle?: Aisle) {
  const [chosen, inStock] = await Promise.all([
    aisle && findChosenProduct(aisle),
    listNewestProducts({ categoryId: category._id, stock: { $gt: 0 } }, PRODUCTS_PER_AISLE + 1),
  ]);
  // A picture without background looks best in the large size.
  const star = chosen ?? inStock.find(({ cutoutUrl }) => cutoutUrl !== null) ?? inStock[0];
  if (!star) return [];

  // Words about a certain product must not stand above another one.
  const words = aisle && (chosen || !aisle.productId) ? aisle : undefined;
  return {
    category: toPublicCategory(category),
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
  const categories = await listActiveCategories();
  const categoriesById = new Map(categories.map((category) => [category.id, category]));

  const arranged = await Promise.all(
    aisles.flatMap((aisle) => {
      const category = categoriesById.get(aisle.categoryId.toString());
      return category ? fillAisle(category, aisle) : [];
    }),
  );
  if (arranged.flat().length > 0) return arranged.flat();

  const automatic = await Promise.all(categories.map((category) => fillAisle(category)));
  return automatic.flat().slice(0, MAX_AISLES);
}

/** The aisles for the editor, also those that visitors do not see now. */
export async function describeAisles({ aisles }: HomeContentDocument) {
  const [categories, products] = await Promise.all([
    CategoryModel.find({ _id: { $in: aisles.map(({ categoryId }) => categoryId) } }),
    describeChosenProducts(aisles.flatMap(({ productId }) => productId?.toString() ?? [])),
  ]);

  return aisles.flatMap(({ categoryId, productId, heading, text }) => {
    const category = categories.find(({ _id }) => _id.equals(categoryId));
    // A deleted category leaves the list with the next saving.
    if (!category) return [];
    return {
      category: {
        id: category.id,
        name: category.name,
        colour: getCategoryColour(category),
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
  const matches = await Promise.all(
    withProduct.map(({ productId, categoryId }) =>
      ProductModel.exists({ _id: productId, categoryId }),
    ),
  );
  if (matches.includes(null)) {
    throw invalidField('aisles', 'The large product must be in the category of its aisle.');
  }
}
