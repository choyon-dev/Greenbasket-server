import type { ClientSession, Types } from 'mongoose';
import { conflict, notFound } from '../../shared/errors/app-error.js';
import { getSkip, type Page, type PageRequest } from '../../shared/http/pagination.js';
import { ProductModel, type ProductDocument } from '../products/product.model.js';
import {
  StockMovementModel,
  type StockMovement,
  type StockMovementDocument,
} from './stock-movement.model.js';

interface StockChange extends Pick<StockMovement, 'change' | 'reason'> {
  productId: Types.ObjectId | string;
  actorId?: Types.ObjectId | null;
  orderId?: Types.ObjectId | null;
  note?: string | null;
}

/**
 * The only way to change stock. Needs a transaction, so that the new quantity and its record are
 * saved together. The condition is part of the update, which makes overselling impossible.
 */
export async function changeStock(
  { productId, change, ...details }: StockChange,
  session: ClientSession,
): Promise<ProductDocument> {
  const product = await ProductModel.findOneAndUpdate(
    { _id: productId, stock: { $gte: -change } },
    { $inc: { stock: change } },
    { returnDocument: 'after', session },
  );

  if (!product) {
    const current = await ProductModel.findById(productId, undefined, { session });
    if (!current) throw notFound('This product does not exist.');
    throw conflict(`Only ${current.stock} of ${current.name} left in stock.`, 'INSUFFICIENT_STOCK');
  }

  // There is enough again, so the next time it runs low is worth a new warning.
  if (product.lowStockNotifiedAt && product.stock > product.lowStockThreshold) {
    product.lowStockNotifiedAt = null;
    await product.save({ session });
  }

  await StockMovementModel.create(
    [{ productId: product._id, change, stockAfter: product.stock, ...details }],
    { session },
  );
  return product;
}

export async function listStockMovements(
  productId: string,
  request: PageRequest,
): Promise<Page<StockMovementDocument>> {
  const [items, totalItems] = await Promise.all([
    StockMovementModel.find({ productId })
      .sort({ createdAt: -1, _id: -1 })
      .skip(getSkip(request))
      .limit(request.limit),
    StockMovementModel.countDocuments({ productId }),
  ]);
  return { items, totalItems };
}

export function toStockMovement(movement: StockMovementDocument) {
  return {
    id: movement.id,
    change: movement.change,
    stockAfter: movement.stockAfter,
    reason: movement.reason,
    orderId: movement.orderId?.toString() ?? null,
    actorId: movement.actorId?.toString() ?? null,
    note: movement.note,
    createdAt: movement.createdAt,
  };
}
