import { conflict, notFound } from '../../shared/errors/app-error.js';
import { generateSlug } from '../../shared/validation/common-schemas.js';
import { ProductModel } from '../products/product.model.js';
import { CategoryModel, type CategoryDocument } from './category.model.js';
import type { CreateCategoryInput, UpdateCategoryInput } from './category.schema.js';

export function listActiveCategories(): Promise<CategoryDocument[]> {
  return CategoryModel.find({ isActive: true }).sort({ name: 1 });
}

export function listAllCategories(): Promise<CategoryDocument[]> {
  return CategoryModel.find().sort({ name: 1 });
}

export function createCategory(input: CreateCategoryInput): Promise<CategoryDocument> {
  const slug = input.slug ?? generateSlug(input.name);
  return CategoryModel.create({ ...input, slug });
}

/** The slug stays the same when the name changes, so existing links keep working. */
export async function updateCategory(
  id: string,
  input: UpdateCategoryInput,
): Promise<CategoryDocument> {
  const category = await CategoryModel.findByIdAndUpdate(
    id,
    { $set: input },
    { returnDocument: 'after', runValidators: true },
  );
  if (!category) throw notFound('This category does not exist.');
  return category;
}

export async function deleteCategory(id: string): Promise<void> {
  if (await ProductModel.exists({ categoryId: id })) {
    throw conflict(
      'Products still use this category. Move them to another category first.',
      'CATEGORY_IN_USE',
    );
  }

  const deleted = await CategoryModel.findByIdAndDelete(id);
  if (!deleted) throw notFound('This category does not exist.');
}

export function toPublicCategory(category: CategoryDocument) {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    imageUrl: category.imageUrl,
  };
}

export function toAdminCategory(category: CategoryDocument) {
  return { ...toPublicCategory(category), isActive: category.isActive };
}
