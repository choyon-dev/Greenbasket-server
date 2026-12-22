import type { Types } from 'mongoose';
import { CategoryModel } from '../../modules/categories/category.model.js';
import type { CategoryDocument } from '../../modules/categories/category.model.js';
import { createCategory, updateCategory } from '../../modules/categories/category.service.js';
import { ContentPageModel } from '../../modules/content/content-page.model.js';
import { createContent } from '../../modules/content/content-page.service.js';
import {
  getAdminHomeContent,
  updateHomeContent,
} from '../../modules/content/home-content.service.js';
import { createCoupon } from '../../modules/coupons/coupon-admin.service.js';
import { CouponModel } from '../../modules/coupons/coupon.model.js';
import type { CreateCouponInput } from '../../modules/coupons/coupon.schema.js';
import { updateProduct } from '../../modules/products/product-admin.service.js';
import { ProductModel } from '../../modules/products/product.model.js';
import type { ProductDocument } from '../../modules/products/product.model.js';
import { getSettings, updateSettings } from '../../modules/settings/settings.service.js';
import type { UpdateSettingsInput } from '../../modules/settings/settings.schema.js';
import { generateSlug } from '../../shared/validation/common-schemas.js';
import { DEMO_CATALOGUE } from '../demo-catalogue/data.js';
import { seedDemoCatalogue } from '../demo-catalogue/seed-demo-catalogue.js';
import { addSamplePictures, SAMPLE_AISLES, SAMPLE_EVERYDAY } from './pictures.js';
import { SAMPLE_SHELVES } from './shelves.js';
import type { SampleShelf } from './shelves.js';
import { SAMPLE_PAGES, SAMPLE_POSTS } from './writing.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Products of an earlier demo catalogue. They are hidden, never deleted, so an order can still show them. */
export const RETIRED_DEMO_PRODUCTS = [
  'Mango Juice',
  'Chanachur',
  'Puffed Rice (Muri)',
  'Milk Powder',
  'Guavas',
  'Mung Dal',
];

const SAMPLE_COUPONS: CreateCouponInput[] = [
  { code: 'WELCOME10', type: 'percent', value: 10, maxDiscount: 100_00, limitPerCustomer: 1 },
  { code: 'BAZAR50', type: 'amount', value: 50_00, minSubtotal: 500_00, usageLimit: 100 },
];

const SAMPLE_SETTINGS = {
  shortDescription:
    'Fresh vegetables, fish, rice and everyday groceries, picked each morning and delivered across Dhaka.',
  businessHours: 'Every day, 8:00 to 22:00',
  supportInfo:
    'Something not right with your order? Call or email us within 24 hours of delivery, and we will refund or replace it.',
  freeDeliveryThreshold: 1000_00,
  deliveryAreas: [
    'Dhanmondi',
    'Mohammadpur',
    'Lalmatia',
    'Gulshan',
    'Banani',
    'Baridhara',
    'Bashundhara',
    'Mirpur',
    'Uttara',
    'Mohakhali',
    'Tejgaon',
  ],
  deliveryNote:
    'Order before 12:00 for delivery the same evening. Later orders arrive the next morning.',
} satisfies UpdateSettingsInput;

const SAMPLE_CONTACT = {
  email: 'hello@greenbasket.example.com',
  phone: '+880 1700-000000',
  address: 'Warehouse 4, Tejgaon Industrial Area, Dhaka 1208',
};

/** Top-level aisles and the products they show first. */
const SAMPLE_PICKS: Record<string, string[]> = {
  'Rice & Grains': ['Chinigura Rice', 'Miniket Rice', 'Atta Flour'],
  'Lentils & Spices': ['Red Lentils (Masoor Dal)', 'Turmeric Powder'],
  Vegetables: ['Tomatoes', 'Spinach', 'Onions'],
  Fruits: ['Mangoes', 'Strawberries'],
  'Fish & Meat': ['Hilsa Fish', 'Shrimp'],
  'Dairy & Eggs': ['Chicken Eggs', 'Paneer'],
  'Oil & Essentials': ['Mustard Oil', 'Honey'],
  'Snacks & Drinks': ['Black Tea', 'Cashew Nuts'],
};

export interface DemoContentReport {
  addedProducts: number;
  updatedProducts: number;
  addedPictures: number;
  addedShelves: number;
  addedPages: number;
  addedPosts: number;
  addedCoupons: number;
  hiddenProducts: number;
}

const findProduct = (name: string) => ProductModel.findOne({ name }).orFail();
const getPicture = (product: ProductDocument) =>
  product.cutoutUrl ?? product.images[0]?.url ?? null;
const isEmpty = (value: string | null | undefined) => !value?.trim();

/**
 * A product without a short description still has the one-line text of an earlier demo catalogue,
 * so it receives the full text. A product with a short description was written since, and stays.
 */
async function writeProductTexts(): Promise<number> {
  let updated = 0;
  for (const { products } of Object.values(DEMO_CATALOGUE)) {
    for (const { name, shortDescription, description } of products) {
      const product = await ProductModel.findOne({ name, shortDescription: null });
      if (!product) continue;
      await updateProduct(product.id, { shortDescription, description });
      updated += 1;
    }
  }
  return updated;
}

/** Fills only the empty fields of each aisle, so words written in the dashboard stay. */
async function writeAisleTexts(): Promise<void> {
  for (const [name, { description, headline, about, seoDescription }] of Object.entries(
    DEMO_CATALOGUE,
  )) {
    const aisle = await CategoryModel.findOne({ name, parentId: null });
    if (!aisle) continue;
    const texts = { description, headline, about, seoDescription };
    const missing = Object.fromEntries(
      Object.entries(texts).filter(([key]) => isEmpty(aisle.get(key) as string | null)),
    );
    if (isEmpty(aisle.seoTitle)) missing.seoTitle = `${name}: fresh groceries delivered`;
    if (Object.keys(missing).length > 0) await updateCategory(aisle.id, missing);
  }
}

/** Shelves that exist already are left alone, with the products an administrator put in them. */
async function addShelves(parent: CategoryDocument, shelves: SampleShelf[]): Promise<number> {
  let added = 0;
  for (const { products, shelves: inner = [], ...details } of shelves) {
    let shelf = await CategoryModel.findOne({ name: details.name, parentId: parent._id });
    if (!shelf) {
      const items = await Promise.all(products.map(findProduct));
      shelf = await createCategory({
        ...details,
        parentId: parent.id,
        imageUrl: items[0] ? getPicture(items[0]) : null,
      });
      await ProductModel.updateMany(
        { _id: { $in: items.map(({ _id }) => _id) } },
        { $set: { categoryId: shelf._id } },
      );
      added += 1;
    }
    added += await addShelves(shelf, inner);
    // Picks must be inside the shelf, so they follow the move.
    if (shelf.pickIds.length === 0) {
      const items = await Promise.all(products.map(findProduct));
      const inside = items.filter(({ categoryId }) => categoryId.equals(shelf._id));
      await updateCategory(shelf.id, { pickIds: inside.slice(0, 2).map(({ id }) => id) });
    }
  }
  return added;
}

async function addCategoryTree(): Promise<number> {
  let added = 0;
  for (const [name, shelves] of Object.entries(SAMPLE_SHELVES)) {
    const aisle = await CategoryModel.findOne({ name, parentId: null });
    if (aisle) added += await addShelves(aisle, shelves);
  }
  for (const [name, products] of Object.entries(SAMPLE_PICKS)) {
    const aisle = await CategoryModel.findOne({ name, parentId: null });
    if (!aisle || aisle.pickIds.length > 0) continue;
    const pickIds = (await Promise.all(products.map(findProduct))).map(({ id }) => id);
    await updateCategory(aisle.id, { pickIds });
  }
  return added;
}

async function addPagesAndPosts(authorId: Types.ObjectId): Promise<[number, number]> {
  const exists = (kind: 'page' | 'post', title: string) =>
    ContentPageModel.exists({ kind, slug: generateSlug(title) });

  let pages = 0;
  for (const page of SAMPLE_PAGES) {
    if (await exists('page', page.title)) continue;
    await createContent('page', page, authorId);
    pages += 1;
  }

  let posts = 0;
  for (const { publishedInDays, ...post } of SAMPLE_POSTS) {
    if (await exists('post', post.title)) continue;
    const isPublished = publishedInDays !== null;
    const publishedAt = isPublished ? new Date(Date.now() + publishedInDays * DAY_MS) : null;
    await createContent('post', { ...post, isPublished, publishedAt }, authorId);
    posts += 1;
  }
  return [pages, posts];
}

async function addCoupons(): Promise<number> {
  let added = 0;
  for (const coupon of SAMPLE_COUPONS) {
    if (await CouponModel.exists({ code: coupon.code })) continue;
    await createCoupon(coupon);
    added += 1;
  }
  return added;
}

/** Fills only the empty settings, so details entered in the dashboard stay. */
async function fillSettings(): Promise<void> {
  const settings = await getSettings();
  const missing: UpdateSettingsInput = {};
  if (isEmpty(settings.shortDescription))
    missing.shortDescription = SAMPLE_SETTINGS.shortDescription;
  if (isEmpty(settings.businessHours)) missing.businessHours = SAMPLE_SETTINGS.businessHours;
  if (isEmpty(settings.supportInfo)) missing.supportInfo = SAMPLE_SETTINGS.supportInfo;
  if (isEmpty(settings.deliveryNote)) missing.deliveryNote = SAMPLE_SETTINGS.deliveryNote;
  if (settings.freeDeliveryThreshold === null) {
    missing.freeDeliveryThreshold = SAMPLE_SETTINGS.freeDeliveryThreshold;
  }
  if (settings.deliveryAreas.length === 0) missing.deliveryAreas = SAMPLE_SETTINGS.deliveryAreas;
  const { email, phone, address } = settings.contact;
  if (isEmpty(email) && isEmpty(phone) && isEmpty(address)) missing.contact = SAMPLE_CONTACT;
  if (Object.keys(missing).length > 0) await updateSettings(missing);
}

/** The home page receives its aisles and everyday products only while both are still empty. */
async function fillHomePage(): Promise<void> {
  const { aisles, featuredProducts } = await getAdminHomeContent();
  if (aisles.length > 0 || featuredProducts.length > 0) return;

  const findId = async (name: string) => (await findProduct(name)).id;
  await updateHomeContent({
    aisles: await Promise.all(
      SAMPLE_AISLES.map(async ([category, product, heading, text]) => ({
        categoryId: (await CategoryModel.findOne({ name: category, parentId: null }).orFail()).id,
        productId: await findId(product),
        heading,
        text,
      })),
    ),
    featuredProductIds: await Promise.all(SAMPLE_EVERYDAY.map(findId)),
  });
}

async function hideRetiredProducts(): Promise<number> {
  const retired = await ProductModel.find({
    name: { $in: RETIRED_DEMO_PRODUCTS },
    isPublished: true,
  });
  for (const product of retired) await updateProduct(product.id, { isPublished: false });
  return retired.length;
}

/**
 * Brings a shop up to the full demo content: products, pictures, shelves, pages, posts, coupons,
 * settings and the home page. It adds what is missing and fills what is empty, so it is safe to run
 * again, and it keeps what an administrator has changed. It adds no orders, reviews or accounts.
 */
export async function seedDemoContent(authorId: Types.ObjectId): Promise<DemoContentReport> {
  const { addedProducts } = await seedDemoCatalogue();
  const updatedProducts = await writeProductTexts();
  await writeAisleTexts();
  const addedPictures = await addSamplePictures();
  const addedShelves = await addCategoryTree();
  const [addedPages, addedPosts] = await addPagesAndPosts(authorId);
  const addedCoupons = await addCoupons();
  await fillSettings();
  await fillHomePage();
  const hiddenProducts = await hideRetiredProducts();

  return {
    addedProducts,
    updatedProducts,
    addedPictures,
    addedShelves,
    addedPages,
    addedPosts,
    addedCoupons,
    hiddenProducts,
  };
}
