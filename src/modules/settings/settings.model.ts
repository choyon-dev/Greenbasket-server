import { model, Schema, type HydratedDocument } from 'mongoose';
import { CATEGORY_COLOURS, type CategoryColour } from '../categories/category-colour.js';

/** The single store has a single settings document. */
export const SETTINGS_ID = 'store';

export interface StoreSettings {
  _id: typeof SETTINGS_ID;
  storeName: string;
  /** One sentence about the store, for the footer and for search engines. */
  shortDescription: string | null;
  logoUrl: string | null;
  /** One of the colour sets of the aisles. The footer of the shop wears it. */
  brandColour: CategoryColour;
  contact: { email: string | null; phone: string | null; address: string | null };
  businessHours: string | null;
  supportInfo: string | null;
  socialLinks: { label: string; url: string }[];
  /** Amounts are whole paisa. */
  deliveryCharge: number;
  freeDeliveryThreshold: number | null;
  deliveryAreas: string[];
  deliveryNote: string | null;
  /** Off leaves only online payment, when a payment service is connected. */
  acceptsCashOnDelivery: boolean;
  /** Card payment is offered only while this is on and Stripe is connected. */
  acceptsCardPayment: boolean;
  /** Off pauses new orders, such as on a holiday. Browsing stays open. */
  isAcceptingOrders: boolean;
  /** Shown to visitors while orders are paused. */
  pausedMessage: string | null;
  /** The smallest item subtotal that can be ordered, before coupons. Null means no minimum. */
  minimumOrderAmount: number | null;
  defaultLowStockThreshold: number;
  /** Receives warnings about low stock. Null switches them off. */
  notificationEmail: string | null;
  currency: 'BDT';
}

export type SettingsDocument = HydratedDocument<StoreSettings>;

const settingsSchema = new Schema<StoreSettings>(
  {
    _id: { type: String, default: SETTINGS_ID },
    storeName: { type: String, default: 'GreenBasket' },
    shortDescription: { type: String, default: null },
    logoUrl: { type: String, default: null },
    brandColour: { type: String, enum: CATEGORY_COLOURS, default: 'leaf' },
    contact: {
      email: { type: String, default: null },
      phone: { type: String, default: null },
      address: { type: String, default: null },
    },
    businessHours: { type: String, default: null },
    supportInfo: { type: String, default: null },
    socialLinks: { type: [{ _id: false, label: String, url: String }], default: [] },
    deliveryCharge: { type: Number, default: 60_00, min: 0 },
    freeDeliveryThreshold: { type: Number, default: null, min: 0 },
    deliveryAreas: { type: [String], default: [] },
    deliveryNote: { type: String, default: null },
    acceptsCashOnDelivery: { type: Boolean, default: true },
    acceptsCardPayment: { type: Boolean, default: true },
    isAcceptingOrders: { type: Boolean, default: true },
    pausedMessage: { type: String, default: null },
    minimumOrderAmount: { type: Number, default: null, min: 0 },
    defaultLowStockThreshold: { type: Number, default: 5, min: 0 },
    notificationEmail: { type: String, default: null },
    currency: { type: String, enum: ['BDT'], default: 'BDT' },
  },
  { timestamps: true },
);

export const SettingsModel = model<StoreSettings>('StoreSettings', settingsSchema, 'storeSettings');
