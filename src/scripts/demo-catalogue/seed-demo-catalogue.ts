import { CategoryModel } from '../../modules/categories/category.model.js';
import { createCategory } from '../../modules/categories/category.service.js';
import { createProduct } from '../../modules/products/product-admin.service.js';
import { ProductModel } from '../../modules/products/product.model.js';
import { createProductSchema } from '../../modules/products/product.schema.js';
import { generateSlug } from '../../shared/validation/common-schemas.js';
import { DEMO_CATALOGUE } from './data.js';

const PAISA_PER_TAKA = 100;

/** Adds what is missing and never changes existing records, so it is safe to run again. */
export async function seedDemoCatalogue(): Promise<{ addedProducts: number }> {
  let addedProducts = 0;

  for (const [categoryName, products] of Object.entries(DEMO_CATALOGUE)) {
    const category =
      (await CategoryModel.findOne({ slug: generateSlug(categoryName) })) ??
      (await createCategory({ name: categoryName }));

    for (const { regularPrice, sellingPrice = regularPrice, ...product } of products) {
      const slug = generateSlug(`${product.name} ${product.unit}`);
      if (await ProductModel.exists({ slug })) continue;

      const input = createProductSchema.parse({
        ...product,
        slug,
        categoryId: category.id,
        regularPrice: regularPrice * PAISA_PER_TAKA,
        sellingPrice: sellingPrice * PAISA_PER_TAKA,
        isPublished: true,
      });
      await createProduct(input, null);
      addedProducts += 1;
    }
  }

  return { addedProducts };
}
