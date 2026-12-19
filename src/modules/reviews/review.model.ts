import { model, Schema, type HydratedDocument, type Types } from 'mongoose';

export const REVIEW_STATUSES = ['waiting', 'approved', 'rejected'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export interface Review {
  productId: Types.ObjectId;
  customerId: Types.ObjectId;
  /** From 1 to 5. */
  rating: number;
  text: string;
  status: ReviewStatus;
  /** Counts the changes of the customer, so that staff cannot approve a text they have not read. */
  revision: number;
  createdAt: Date;
  updatedAt: Date;
}

export type ReviewDocument = HydratedDocument<Review>;

const reviewSchema = new Schema<Review>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    text: { type: String, default: '' },
    status: { type: String, enum: REVIEW_STATUSES, default: 'waiting' },
    revision: { type: Number, default: 1 },
  },
  { timestamps: true },
);

reviewSchema.index({ productId: 1, customerId: 1 }, { unique: true });
reviewSchema.index({ status: 1, updatedAt: -1 });

export const ReviewModel = model<Review>('Review', reviewSchema);
