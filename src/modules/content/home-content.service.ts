import { invalidField } from '../../shared/errors/app-error.js';
import { listActiveCategories, toPublicCategory } from '../categories/category.service.js';
import {
  findVisibleProducts,
  getDiscountedFilter,
  listNewestProducts,
} from '../products/catalogue.service.js';
import { toPublicProduct } from '../products/product.mapper.js';
import { ProductModel } from '../products/product.model.js';
import {
  HOME_CONTENT_ID,
  HomeContentModel,
  type HomeContentDocument,
  type HomeSectionKey,
} from './home-content.model.js';
import { HOME_CONTENT_DEFAULTS } from './home-content-defaults.js';
import { MAX_BAG_PRODUCTS, type UpdateHomeContentInput } from './home-content.schema.js';

const PRODUCTS_PER_SECTION = 8;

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

/** Only products that can be bought now, because a tap puts them into the cart. */
async function listBagProducts(content: HomeContentDocument) {
  const chosen = await findVisibleProducts(content.bagProductIds.map(String));
  const available = chosen.filter(({ stock }) => stock > 0);
  if (available.length > 0) return available;
  const featured = await listFeaturedProducts(content);
  return featured.filter(({ stock }) => stock > 0).slice(0, MAX_BAG_PRODUCTS);
}

/** What each section shows. Products and categories are read now, so they are never out of date. */
const SECTION_LOADERS: Record<
  HomeSectionKey,
  (content: HomeContentDocument) => Promise<unknown[]> | unknown[]
> = {
  categories: async () => (await listActiveCategories()).map(toPublicCategory),
  featured: async (content) => (await listFeaturedProducts(content)).map(toPublicProduct),
  offers: async () =>
    (await listNewestProducts(getDiscountedFilter(), PRODUCTS_PER_SECTION)).map(toPublicProduct),
  order_steps: ({ orderSteps }) => orderSteps.map(({ title, text }) => ({ title, text })),
  benefits: ({ benefits }) => benefits.map(({ title, text }) => ({ title, text })),
  assistant: ({ assistantQuestions }) => [...assistantQuestions],
};

/** A page that was saved before a section existed gets this section at the end. */
function getSections({ sections }: HomeContentDocument) {
  const missing = HOME_CONTENT_DEFAULTS.sections.filter(
    ({ key }) => !sections.some((section) => section.key === key),
  );
  return [...sections, ...missing].map(({ key, heading, isVisible }) => ({
    key,
    heading,
    isVisible,
  }));
}

function getEditableFields(content: HomeContentDocument) {
  const { heroSlides, benefits, orderSteps, assistantQuestions } = content;
  return {
    heroSlides: heroSlides.map(({ heading, text, imageUrl, imageAlt, buttonLabel, link }) => ({
      heading,
      text,
      imageUrl,
      imageAlt,
      buttonLabel,
      link,
    })),
    sections: getSections(content),
    benefits: benefits.map(({ title, text }) => ({ title, text })),
    orderSteps: orderSteps.map(({ title, text }) => ({ title, text })),
    assistantQuestions: [...assistantQuestions],
  };
}

/** The finished home page for visitors. A section without content is left out. */
export async function getHomePage() {
  const content = await getHomeContent();
  const { heroSlides, sections } = getEditableFields(content);
  const [bagProducts, ...filled] = await Promise.all([
    listBagProducts(content),
    ...sections
      .filter(({ isVisible }) => isVisible)
      .map(async ({ key, heading }) => ({
        key,
        heading,
        items: await SECTION_LOADERS[key](content),
      })),
  ]);
  return {
    heroSlides,
    bagProducts: bagProducts.map(toPublicProduct),
    sections: filled.filter(({ items }) => items.length > 0),
  };
}

/** Chosen products for the editor, also those that visitors do not see now. */
async function describeChosenProducts(ids: string[]) {
  const [products, visibleProducts] = await Promise.all([
    ProductModel.find({ _id: { $in: ids } }),
    findVisibleProducts(ids),
  ]);
  const productsById = new Map(products.map((product) => [product.id, product]));
  const visibleIds = new Set(visibleProducts.map(({ id }) => id));

  return ids.flatMap((id) => {
    const product = productsById.get(id);
    if (!product) return [];
    return {
      id,
      name: product.name,
      unit: product.unit,
      imageUrl: product.images[0]?.url ?? null,
      isVisible: visibleIds.has(id),
    };
  });
}

async function toAdminHomeContent(content: HomeContentDocument) {
  const [bagProducts, featuredProducts] = await Promise.all([
    describeChosenProducts(content.bagProductIds.map(String)),
    describeChosenProducts(getFeaturedIds(content)),
  ]);
  return { ...getEditableFields(content), bagProducts, featuredProducts };
}

export async function getAdminHomeContent() {
  return toAdminHomeContent(await getHomeContent());
}

export async function updateHomeContent(input: UpdateHomeContentInput) {
  for (const field of ['bagProductIds', 'featuredProductIds'] as const) {
    const ids = input[field];
    if (ids && (await ProductModel.countDocuments({ _id: { $in: ids } })) !== ids.length) {
      throw invalidField(field, 'One of these products does not exist.');
    }
  }

  const content = await getHomeContent();
  content.set(input);
  return toAdminHomeContent(await content.save());
}
