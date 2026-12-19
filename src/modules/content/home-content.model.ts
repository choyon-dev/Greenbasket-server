import { model, Schema, type HydratedDocument, type Types } from 'mongoose';
import { HOME_CONTENT_DEFAULTS } from './home-content-defaults.js';

/** The store has one home page, so there is one document. */
export const HOME_CONTENT_ID = 'home';

/** Everything that can stand below the hero. */
export const HOME_SECTION_KEYS = [
  'categories',
  'featured',
  'offers',
  'order_steps',
  'benefits',
] as const;
export type HomeSectionKey = (typeof HOME_SECTION_KEYS)[number];

export interface HeroSlide {
  heading: string;
  text: string;
  imageUrl: string | null;
  imageAlt: string;
  buttonLabel: string;
  /** A path inside the shop. */
  link: string;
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
  heroSlides: HeroSlide[];
  sections: HomeSection[];
  /** In the chosen order. Empty means that the newest products are shown. */
  featuredProductIds: Types.ObjectId[];
  benefits: TextItem[];
  orderSteps: TextItem[];
}

export type HomeContentDocument = HydratedDocument<HomeContent>;

const text = { type: String, required: true };
const textItems = { _id: false, title: text, text };

const homeContentSchema = new Schema<HomeContent>(
  {
    _id: { type: String, default: HOME_CONTENT_ID },
    heroSlides: {
      type: [
        {
          _id: false,
          heading: text,
          text: { type: String, default: '' },
          imageUrl: { type: String, default: null },
          imageAlt: { type: String, default: '' },
          buttonLabel: text,
          link: text,
        },
      ],
      default: HOME_CONTENT_DEFAULTS.heroSlides,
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
    featuredProductIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Product' }], default: [] },
    benefits: { type: [textItems], default: HOME_CONTENT_DEFAULTS.benefits },
    orderSteps: { type: [textItems], default: HOME_CONTENT_DEFAULTS.orderSteps },
  },
  { timestamps: true },
);

export const HomeContentModel = model<HomeContent>('HomeContent', homeContentSchema, 'homeContent');
