import { model, Schema, type HydratedDocument, type Types } from 'mongoose';
import { HOME_CONTENT_DEFAULTS } from './home-content-defaults.js';

/** The store has one home page, so there is one document. */
export const HOME_CONTENT_ID = 'home';

/** Everything that can stand below the aisles. */
export const HOME_SECTION_KEYS = [
  'featured',
  'offers',
  'order_steps',
  'benefits',
  'reviews',
  'assistant',
] as const;
export type HomeSectionKey = (typeof HOME_SECTION_KEYS)[number];

/** One coloured category at the top of the page, with a large word and a large product. */
export interface Aisle {
  categoryId: Types.ObjectId;
  /** Null means that the shop chooses one that is in stock. */
  productId: Types.ObjectId | null;
  /** The large word. Empty means the name of the category. */
  heading: string;
  /** Empty means the description of the category. */
  text: string;
}

/** How the aisles follow each other without a tap. */
export interface AisleSlides {
  isAutomatic: boolean;
  /** How long one aisle stays. */
  seconds: number;
}

/** The place in the list is the place on the page. */
export interface HomeSection {
  key: HomeSectionKey;
  heading: string;
  isVisible: boolean;
}

export interface TextItem {
  title: string;
  text: string;
}

export interface HomeContent {
  _id: typeof HOME_CONTENT_ID;
  /** In the chosen order. Empty means that every category is shown. */
  aisles: Aisle[];
  aisleSlides: AisleSlides;
  sections: HomeSection[];
  /** In the chosen order. Empty means that the newest products are shown. */
  featuredProductIds: Types.ObjectId[];
  benefits: TextItem[];
  orderSteps: TextItem[];
  /** Examples that visitors can send to the shopping assistant with one tap. */
  assistantQuestions: string[];
}

export type HomeContentDocument = HydratedDocument<HomeContent>;

const text = { type: String, required: true };
const textItems = { _id: false, title: text, text };

const homeContentSchema = new Schema<HomeContent>(
  {
    _id: { type: String, default: HOME_CONTENT_ID },
    aisles: {
      type: [
        {
          _id: false,
          categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
          productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
          heading: { type: String, default: '' },
          text: { type: String, default: '' },
        },
      ],
      default: [],
    },
    aisleSlides: {
      isAutomatic: { type: Boolean, default: HOME_CONTENT_DEFAULTS.aisleSlides.isAutomatic },
      seconds: { type: Number, default: HOME_CONTENT_DEFAULTS.aisleSlides.seconds },
    },
    sections: {
      type: [
        {
          _id: false,
          key: { type: String, enum: HOME_SECTION_KEYS, required: true },
          heading: text,
          isVisible: { type: Boolean, required: true },
        },
      ],
      default: HOME_CONTENT_DEFAULTS.sections,
    },
    featuredProductIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
      default: [],
    },
    benefits: { type: [textItems], default: HOME_CONTENT_DEFAULTS.benefits },
    orderSteps: { type: [textItems], default: HOME_CONTENT_DEFAULTS.orderSteps },
    assistantQuestions: { type: [String], default: HOME_CONTENT_DEFAULTS.assistantQuestions },
  },
  { timestamps: true },
);

export const HomeContentModel = model<HomeContent>('HomeContent', homeContentSchema, 'homeContent');
