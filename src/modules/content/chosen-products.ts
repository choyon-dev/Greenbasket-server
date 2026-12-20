import { findVisibleProducts } from '../products/catalogue.service.js';
import { ProductModel } from '../products/product.model.js';

/** Chosen products for the editor, also those that visitors do not see now. */
export async function describeChosenProducts(ids: string[]) {
  const [products, visibleProducts] = await Promise.all([
    ProductModel.find({ _id: { $in: ids } }),
    findVisibleProducts(ids),
  ]);
  const productsById = new Map(products.map((product) => [product.id, product]));
  const visibleIds = new Set(visibleProducts.map(({ id }) => id));

  return ids.flatMap((id) => {
    const product = productsById.get(id);
    if (!product) return [];
    return {
      id,
      name: product.name,
      unit: product.unit,
      imageUrl: product.images[0]?.url ?? null,
      isVisible: visibleIds.has(id),
    };
  });
}
