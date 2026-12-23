import { model, Schema, type HydratedDocument } from 'mongoose';

/** Forgotten after half a year without a new question about it. */
const KEEP_SECONDS = 180 * 24 * 60 * 60;

/**
 * Something customers asked the assistant for that the shop could not offer, such as a product it
 * does not sell. Only the short topic is kept, never the question or who asked.
 */
export interface AskedQuestion {
  topic: string;
  count: number;
  lastAskedAt: Date;
  createdAt: Date;
}

const askedQuestionSchema = new Schema<AskedQuestion>(
  {
    topic: { type: String, required: true, unique: true },
    count: { type: Number, default: 1, min: 1 },
    lastAskedAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
askedQuestionSchema.index({ lastAskedAt: 1 }, { expireAfterSeconds: KEEP_SECONDS });
askedQuestionSchema.index({ count: -1, lastAskedAt: -1 });

export type AskedQuestionDocument = HydratedDocument<AskedQuestion>;
export const AskedQuestionModel = model<AskedQuestion>('AskedQuestion', askedQuestionSchema);
