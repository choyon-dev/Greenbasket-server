import mongoose, { type Types } from 'mongoose';
import { notFound } from '../../shared/errors/app-error.js';
import { generateSlug } from '../../shared/validation/common-schemas.js';
import type { ActivityAction } from '../activity/activity.model.js';
import { recordActivity } from '../activity/activity.service.js';
import { describeProductChanges } from './product-activity.js';
import { assertCategoryExists, getProductForAdmin } from './product-admin.service.js';
import { toAdminProduct } from './product.mapper.js';
import { ProductModel, type ProductDocument } from './product.model.js';
import { MAX_NAME_LENGTH, type BulkProductInput } from './product.schema.js';

function applyBulkAction(product: ProductDocument, input: BulkProductInput): void {
  switch (input.action) {
    case 'publish':
      product.isPublished = true;
      break;
    case 'hide':
      product.isPublished = false;
      break;
    case 'archive':
      product.archivedAt ??= new Date();
      break;
    case 'restore':
      product.archivedAt = null;
      break;
    case 'move':
      product.set({ categoryId: input.categoryId });
      break;
  }
}

/** Changes all chosen products or none of them. Returns how many are different now. */
export async function changeProducts(
  input: BulkProductInput,
  actorId: Types.ObjectId,
): Promise<number> {
  if (input.action === 'move') await assertCategoryExists(input.categoryId);
  const activity: ActivityAction =
    input.action === 'archive' ? 'product.archived' : 'product.updated';

  return mongoose.connection.transaction(async (session) => {
    const products = await ProductModel.find({ _id: { $in: input.ids } }, undefined, { session });
    if (products.length !== input.ids.length) {
      throw notFound('One of these products does not exist any more. Nothing was changed.');
    }

    let changedCount = 0;
    for (const product of products) {
      const before = toAdminProduct(product);
      applyBulkAction(product, input);
      if (!product.isModified()) continue;

      const after = toAdminProduct(await product.save({ session }));
      await recordActivity(
        {
          actorId,
          action: activity,
          target: product.name,
          changes: describeProductChanges(before, after),
        },
        session,
      );
      changedCount += 1;
    }
    return changedCount;
  });
}

async function findFreeSlug(base: string): Promise<string> {
  for (let number = 1; ; number += 1) {
    const slug = number === 1 ? base : `${base}-${number}`;
    if (!(await ProductModel.exists({ slug }))) return slug;
  }
}

/**
 * Starts a similar product. The copy is a draft without stock, SKU and offer period, because those
 * belong to the original.
 */
export async function duplicateProduct(id: string): Promise<ProductDocument> {
  const original = await getProductForAdmin(id);
  const suffix = ' (copy)';
  const name = `${original.name.slice(0, MAX_NAME_LENGTH - suffix.length)}${suffix}`;

  return ProductModel.create({
    name,
    slug: await findFreeSlug(generateSlug(`${name} ${original.unit}`)),
    shortDescription: original.shortDescription,
    description: original.description,
    categoryId: original.categoryId,
    images: original.images,
    cutoutUrl: original.cutoutUrl,
    unit: original.unit,
    regularPrice: original.regularPrice,
    sellingPrice: original.sellingPrice,
    lowStockThreshold: original.lowStockThreshold,
  });
}
