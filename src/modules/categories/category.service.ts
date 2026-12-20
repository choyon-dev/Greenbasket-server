import { getNextPosition, savePositions } from '../../shared/database/positions.js';
import { conflict, notFound } from '../../shared/errors/app-error.js';
import { generateSlug } from '../../shared/validation/common-schemas.js';
import { ProductModel } from '../products/product.model.js';
import { getCategoryColour, getLeastUsedColour } from './category-colour.js';
import { CategoryModel, type CategoryDocument } from './category.model.js';
import type { CreateCategoryInput, UpdateCategoryInput } from './category.schema.js';

const CATEGORY_ORDER = { position: 1, name: 1 } as const;

export function listActiveCategories(): Promise<CategoryDocument[]> {
  return CategoryModel.find({ isActive: true }).sort(CATEGORY_ORDER);
}

export function listAllCategories(): Promise<CategoryDocument[]> {
  return CategoryModel.find().sort(CATEGORY_ORDER);
}

export async function createCategory(input: CreateCategoryInput): Promise<CategoryDocument> {
  const slug = input.slug ?? generateSlug(input.name);
  const position = await getNextPosition(CategoryModel, {});
  const colour = input.colour ?? getLeastUsedColour(await CategoryModel.find());
  return CategoryModel.create({ ...input, slug, position, colour });
}

export function arrangeCategories(ids: string[]): Promise<void> {
  return savePositions(CategoryModel, {}, ids);
}

interface CategoryChange {
  before: CategoryDocument;
  after: CategoryDocument;
}

/** The slug stays the same when the name changes, so existing links keep working. */
export async function updateCategory(
  id: string,
  input: UpdateCategoryInput,
): Promise<CategoryChange> {
  const before = await CategoryModel.findById(id);
  const after = await CategoryModel.findByIdAndUpdate(
    id,
    { $set: input },
    { returnDocument: 'after', runValidators: true },
  );
  if (!before || !after) throw notFound('This category does not exist.');
  return { before, after };
}

export async function deleteCategory(id: string): Promise<CategoryDocument> {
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

export function toPublicCategory(category: CategoryDocument) {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    imageUrl: category.imageUrl,
    colour: getCategoryColour(category),
  };
}

export function toAdminCategory(category: CategoryDocument) {
  return { ...toPublicCategory(category), isActive: category.isActive };
}
