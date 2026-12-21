import { invalidField } from '../../shared/errors/app-error.js';
import {
  findVisibleProducts,
  getDiscountedFilter,
  listNewestProducts,
} from '../products/catalogue.service.js';
import { toPublicProduct } from '../products/product.mapper.js';
import { listHomeReviews } from '../reviews/review.service.js';
import { ProductModel } from '../products/product.model.js';
import { checkAisles, describeAisles, listAisles } from './aisles.service.js';
import { describeChosenProducts } from '../products/chosen-products.js';
import {
  HOME_CONTENT_ID,
  HOME_SECTION_KEYS,
  HomeContentModel,
  type HomeContentDocument,
  type HomeSectionKey,
} from './home-content.model.js';
import { HOME_CONTENT_DEFAULTS } from './home-content-defaults.js';
import type { UpdateHomeContentInput } from './home-content.schema.js';

const PRODUCTS_PER_SECTION = 8;
/** Every offer is a large row. The shop page has the others. */
const OFFERS_ON_HOME_PAGE = 6;

/** Returns the content and creates it with the defaults on first use. */
async function getHomeContent(): Promise<HomeContentDocument> {
  const existing = await HomeContentModel.findById(HOME_CONTENT_ID);
  if (existing) return existing;

  // An upsert, so that simultaneous first requests still create one document.
  return HomeContentModel.findByIdAndUpdate(
    HOME_CONTENT_ID,
    {},
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
}

function getFeaturedIds(content: HomeContentDocument): string[] {
  return content.featuredProductIds.map(String);
}

async function listFeaturedProducts(content: HomeContentDocument) {
  const chosen = await findVisibleProducts(getFeaturedIds(content));
  return chosen.length > 0 ? chosen : listNewestProducts({}, PRODUCTS_PER_SECTION);
}

/** The items of a section, and anything else that it shows. */
type SectionContent = { items: unknown[] } & Record<string, unknown>;

const onlyItems = async (items: Promise<unknown[]> | unknown[]): Promise<SectionContent> => ({
  items: await items,
});

/** What each section shows. Products and reviews are read now, so they are never out of date. */
const SECTION_LOADERS: Record<
  HomeSectionKey,
  (content: HomeContentDocument) => Promise<SectionContent>
> = {
  featured: async (content) =>
    onlyItems((await listFeaturedProducts(content)).map(toPublicProduct)),
  offers: async () =>
    onlyItems(
      (await listNewestProducts(getDiscountedFilter(), OFFERS_ON_HOME_PAGE)).map(toPublicProduct),
    ),
  order_steps: ({ orderSteps }) =>
    onlyItems(orderSteps.map(({ title, text }) => ({ title, text }))),
  benefits: ({ benefits }) => onlyItems(benefits.map(({ title, text }) => ({ title, text }))),
  reviews: () => listHomeReviews(),
  assistant: ({ assistantQuestions }) => onlyItems([...assistantQuestions]),
};

/**
 * The sections that exist today. A page may have been saved before one of them existed, or with one
 * that is gone. A missing section stands at the end.
 */
function getSections({ sections }: HomeContentDocument) {
  const saved = sections.filter(({ key }) => HOME_SECTION_KEYS.includes(key));
  const missing = HOME_CONTENT_DEFAULTS.sections.filter(
    ({ key }) => !saved.some((section) => section.key === key),
  );
  return [...saved, ...missing].map(({ key, heading, isVisible }) => ({ key, heading, isVisible }));
}

const getAisleSlides = ({ aisleSlides: { isAutomatic, seconds } }: HomeContentDocument) => ({
  isAutomatic,
  seconds,
});

/** The finished home page for visitors. A section without content is left out. */
export async function getHomePage() {
  const content = await getHomeContent();
  const [aisles, ...sections] = await Promise.all([
    listAisles(content),
    ...getSections(content)
      .filter(({ isVisible }) => isVisible)
      .map(async ({ key, heading }) => ({
        key,
        heading,
        ...(await SECTION_LOADERS[key](content)),
      })),
  ]);
  return {
    aisles,
    aisleSlides: getAisleSlides(content),
    sections: sections.filter(({ items }) => items.length > 0),
  };
}

async function toAdminHomeContent(content: HomeContentDocument) {
  const [aisles, featuredProducts] = await Promise.all([
    describeAisles(content),
    describeChosenProducts(getFeaturedIds(content)),
  ]);
  const { benefits, orderSteps, assistantQuestions } = content;
  return {
    aisles,
    aisleSlides: getAisleSlides(content),
    sections: getSections(content),
    featuredProducts,
    benefits: benefits.map(({ title, text }) => ({ title, text })),
    orderSteps: orderSteps.map(({ title, text }) => ({ title, text })),
    assistantQuestions: [...assistantQuestions],
  };
}

export async function getAdminHomeContent() {
  return toAdminHomeContent(await getHomeContent());
}

export async function updateHomeContent(input: UpdateHomeContentInput) {
  const { aisles, featuredProductIds: ids } = input;
  if (ids && (await ProductModel.countDocuments({ _id: { $in: ids } })) !== ids.length) {
    throw invalidField('featuredProductIds', 'One of these products does not exist.');
  }
  if (aisles) await checkAisles(aisles);

  const content = await getHomeContent();
  content.set(input);
  return toAdminHomeContent(await content.save());
}
