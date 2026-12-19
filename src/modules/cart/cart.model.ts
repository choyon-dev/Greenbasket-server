import { model, Schema, type HydratedDocument, type Types } from 'mongoose';

export interface CartItem {
  productId: Types.ObjectId;
  quantity: number;
}

/** Holds no prices: they are always read from the product. */
export interface Cart {
  customerId: Types.ObjectId;
  items: CartItem[];
}

export type CartDocument = HydratedDocument<Cart>;

const cartSchema = new Schema<Cart>(
  {
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: {
      type: [
        {
          _id: false,
          productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
          quantity: { type: Number, required: true, min: 1 },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

export const CartModel = model<Cart>('Cart', cartSchema);
