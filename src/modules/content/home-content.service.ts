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
import type { UpdateHomeContentInput } from './home-content.schema.js';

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
};

function getEditableFields({ heroSlides, sections, benefits, orderSteps }: HomeContentDocument) {
  return {
    heroSlides: heroSlides.map(({ heading, text, imageUrl, imageAlt, buttonLabel, link }) => ({
      heading,
      text,
      imageUrl,
      imageAlt,
      buttonLabel,
      link,
    })),
    sections: sections.map(({ key, heading, isVisible }) => ({ key, heading, isVisible })),
    benefits: benefits.map(({ title, text }) => ({ title, text })),
    orderSteps: orderSteps.map(({ title, text }) => ({ title, text })),
  };
}

/** The finished home page for visitors. A section without content is left out. */
export async function getHomePage() {
  const content = await getHomeContent();
  const { heroSlides, sections } = getEditableFields(content);
  const filled = await Promise.all(
    sections
      .filter(({ isVisible }) => isVisible)
      .map(async ({ key, heading }) => ({
        key,
        heading,
        items: await SECTION_LOADERS[key](content),
      })),
  );
  return { heroSlides, sections: filled.filter(({ items }) => items.length > 0) };
}

/** The content for the editor. It also names chosen products that visitors do not see now. */
async function toAdminHomeContent(content: HomeContentDocument) {
  const ids = getFeaturedIds(content);
  const [products, visibleProducts] = await Promise.all([
    ProductModel.find({ _id: { $in: ids } }),
    findVisibleProducts(ids),
  ]);
  const productsById = new Map(products.map((product) => [product.id, product]));
  const visibleIds = new Set(visibleProducts.map(({ id }) => id));

  return {
    ...getEditableFields(content),
    featuredProducts: ids.flatMap((id) => {
      const product = productsById.get(id);
      if (!product) return [];
      return {
        id,
        name: product.name,
        unit: product.unit,
        imageUrl: product.images[0]?.url ?? null,
        isVisible: visibleIds.has(id),
      };
    }),
  };
}

export async function getAdminHomeContent() {
  return toAdminHomeContent(await getHomeContent());
}

export async function updateHomeContent(input: UpdateHomeContentInput) {
  const { featuredProductIds } = input;
  if (featuredProductIds) {
    const found = await ProductModel.countDocuments({ _id: { $in: featuredProductIds } });
    if (found !== featuredProductIds.length) {
      throw invalidField('featuredProductIds', 'One of these products does not exist.');
    }
  }

  const content = await getHomeContent();
  content.set(input);
  return toAdminHomeContent(await content.save());
}
