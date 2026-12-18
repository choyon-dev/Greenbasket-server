import { model, Schema, type HydratedDocument } from 'mongoose';

export interface Category {
  name: string;
  slug: string;
  imageUrl: string | null;
  isActive: boolean;
}

export type CategoryDocument = HydratedDocument<Category>;

const categorySchema = new Schema<Category>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    imageUrl: { type: String, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const CategoryModel = model<Category>('Category', categorySchema);
