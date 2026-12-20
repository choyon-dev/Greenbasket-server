import { model, Schema, type HydratedDocument } from 'mongoose';
import { CATEGORY_COLOURS, type CategoryColour } from './category-colour.js';

export interface Category {
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  /** Null until somebody chooses one. Read it with `getCategoryColour`. */
  colour: CategoryColour | null;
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
    colour: { type: String, enum: [...CATEGORY_COLOURS, null], default: null },
    isActive: { type: Boolean, default: true },
    position: { type: Number, default: null },
  },
  { timestamps: true },
);

export const CategoryModel = model<Category>('Category', categorySchema);
