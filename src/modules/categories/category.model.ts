import { model, Schema, type HydratedDocument, type Types } from 'mongoose';
import { CATEGORY_COLOURS, type CategoryColour } from './category-colour.js';

export interface Category {
  name: string;
  /** Unique in the whole shop, so a link stays right when the category moves. */
  slug: string;
  /** Null at the top of the tree. */
  parentId: Types.ObjectId | null;
  /** From the top of the tree down to the parent. Kept with the parent, for quick branch queries. */
  ancestorIds: Types.ObjectId[];
  /** A short text under the name. */
  description: string | null;
  /** The feature picture of the category page. */
  imageUrl: string | null;
  /** Null takes the colour of the parent. Read it with `resolveColour`. */
  colour: CategoryColour | null;
  isActive: boolean;
  /** Among the siblings. Null until somebody arranges them; they are then sorted by name. */
  position: number | null;
  /** A line under the name on the category page. */
  headline: string | null;
  /** The longer text at the end of the category page. */
  about: string | null;
  /** Products of this branch shown first on its page, in this order. */
  pickIds: Types.ObjectId[];
  /** For the browser tab and search engines. The name and the description stand in. */
  seoTitle: string | null;
  seoDescription: string | null;
}

export type CategoryDocument = HydratedDocument<Category>;

const categorySchema = new Schema<Category>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    parentId: { type: Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    ancestorIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Category' }],
      default: [],
      index: true,
    },
    description: { type: String, default: null },
    imageUrl: { type: String, default: null },
    colour: { type: String, enum: [...CATEGORY_COLOURS, null], default: null },
    isActive: { type: Boolean, default: true },
    position: { type: Number, default: null },
    headline: { type: String, default: null },
    about: { type: String, default: null },
    pickIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Product' }], default: [] },
    seoTitle: { type: String, default: null },
    seoDescription: { type: String, default: null },
  },
  { timestamps: true },
);

export const CategoryModel = model<Category>('Category', categorySchema);
