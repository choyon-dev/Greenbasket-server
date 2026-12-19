import { model, Schema, type HydratedDocument, type Types } from 'mongoose';

/** A `page` such as "About us" has a fixed place. A `post` belongs to the blog. */
export const CONTENT_KINDS = ['page', 'post'] as const;
export type ContentKind = (typeof CONTENT_KINDS)[number];

export interface ContentPage {
  kind: ContentKind;
  title: string;
  slug: string;
  /** Markdown. HTML inside it is never rendered. */
  body: string;
  isPublished: boolean;
  /** Pages only. */
  showInFooter: boolean;
  /** Pages only: the place in the footer. Null until somebody arranges the pages. */
  position: number | null;
  /** Posts only: a short summary for lists. */
  excerpt: string | null;
  coverImageUrl: string | null;
  /** Posts only: a published post appears from this moment. */
  publishedAt: Date | null;
  authorId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export type ContentPageDocument = HydratedDocument<ContentPage>;

const contentPageSchema = new Schema<ContentPage>(
  {
    kind: { type: String, enum: CONTENT_KINDS, required: true, immutable: true },
    title: { type: String, required: true },
    slug: { type: String, required: true },
    body: { type: String, required: true },
    isPublished: { type: Boolean, default: false },
    showInFooter: { type: Boolean, default: false },
    position: { type: Number, default: null },
    excerpt: { type: String, default: null },
    coverImageUrl: { type: String, default: null },
    publishedAt: { type: Date, default: null },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

contentPageSchema.index({ slug: 1, kind: 1 }, { unique: true });
contentPageSchema.index({ kind: 1, publishedAt: -1 });

export const ContentPageModel = model<ContentPage>(
  'ContentPage',
  contentPageSchema,
  'contentPages',
);
