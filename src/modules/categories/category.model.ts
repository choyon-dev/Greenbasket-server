import { model, Schema, type HydratedDocument } from 'mongoose';

export interface Category {
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
  /** Null until somebody arranges the categories. They are then sorted by name. */
  position: number | null;
}

export type CategoryDocument = HydratedDocument<Category>;

const categorySchema = new Schema<Category>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: null },
    imageUrl: { type: String, default: null },
    isActive: { type: Boolean, default: true },
    position: { type: Number, default: null },
  },
  { timestamps: true },
);

export const CategoryModel = model<Category>('Category', categorySchema);
