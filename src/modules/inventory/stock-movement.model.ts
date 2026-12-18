import { model, Schema, type HydratedDocument, type Types } from 'mongoose';

export const STOCK_MOVEMENT_REASONS = ['initial', 'adjustment', 'order', 'cancellation'] as const;

export interface StockMovement {
  productId: Types.ObjectId;
  /** Positive when stock was added, negative when it was removed. */
  change: number;
  stockAfter: number;
  reason: (typeof STOCK_MOVEMENT_REASONS)[number];
  orderId: Types.ObjectId | null;
  /** The user who caused the change, or null for the system. */
  actorId: Types.ObjectId | null;
  note: string | null;
  createdAt: Date;
}

export type StockMovementDocument = HydratedDocument<StockMovement>;

const stockMovementSchema = new Schema<StockMovement>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    change: { type: Number, required: true },
    stockAfter: { type: Number, required: true, min: 0 },
    reason: { type: String, enum: STOCK_MOVEMENT_REASONS, required: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    note: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

stockMovementSchema.index({ productId: 1, createdAt: -1 });

export const StockMovementModel = model<StockMovement>(
  'StockMovement',
  stockMovementSchema,
  'stockMovements',
);
