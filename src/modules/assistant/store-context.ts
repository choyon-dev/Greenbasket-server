import { formatTaka } from '../../shared/text/money.js';
import { toDhakaDay } from '../../shared/time/dhaka-time.js';
import { getVisibleCategories, loadCategoryTree } from '../categories/category.service.js';
import { getSlugPath } from '../categories/category-tree.js';
import { hasPublicPosts, listPublicPages } from '../content/content-page.service.js';
import type { Services } from '../integrations/services.js';
import { getSettings } from '../settings/settings.service.js';
import type { AssistantLink, AssistantStore } from './assistant-model.js';
import type { AssistantSettingsInput } from './assistant-settings.schema.js';
import { DEFAULT_ASSISTANT_NAME, getAssistantSettings } from './assistant-settings.service.js';

const MAX_CATEGORY_LINKS = 40;
const MAX_CONTENT_LINKS = 20;

/** Pages that every visitor has. */
const SHOP_PAGES: AssistantLink[] = [
  { path: '/', title: 'Home' },
  { path: '/shop', title: 'All products' },
  { path: '/cart', title: 'Cart' },
];

/** Pages of a signed-in customer. */
const ACCOUNT_PAGES: AssistantLink[] = [
  { path: '/checkout', title: 'Checkout' },
  { path: '/account/orders', title: 'My orders' },
  { path: '/account/saved', title: 'Saved products' },
  { path: '/account/addresses', title: 'My addresses' },
  { path: '/account/profile', title: 'My profile' },
];

export interface StoreContext {
  store: AssistantStore;
  /** The only pages that an answer may link to, by their path. */
  links: Map<string, AssistantLink>;
}

interface StoreContextOptions {
  services: Services;
  isCustomer: boolean;
  /** Settings that are not saved yet, for a try in the dashboard. */
  draft?: AssistantSettingsInput;
  now?: Date;
}

/** The facts of the shop that the assistant may use, from the settings and the catalogue. */
export async function loadStoreContext({
  services,
  isCustomer,
  draft,
  now = new Date(),
}: StoreContextOptions): Promise<StoreContext> {
  const [settings, saved, gateway, tree, pages, hasBlog] = await Promise.all([
    getSettings(),
    draft ? null : getAssistantSettings(),
    services.getPaymentGateway(),
    loadCategoryTree(),
    listPublicPages(),
    hasPublicPosts(),
  ]);
  const assistant = draft ?? saved;
  const categories = getVisibleCategories(tree).map((category) => {
    const node = tree.byId.get(category.id);
    const path = node ? getSlugPath(node, tree.byId).join('/') : category.slug;
    return { path: `/shop/${path}`, title: category.name };
  });

  const linkList: AssistantLink[] = [
    ...SHOP_PAGES,
    ...(isCustomer ? ACCOUNT_PAGES : [{ path: '/login', title: 'Sign in or register' }]),
    ...(hasBlog ? [{ path: '/blog', title: 'Blog' }] : []),
    ...categories.slice(0, MAX_CATEGORY_LINKS),
    ...pages
      .slice(0, MAX_CONTENT_LINKS)
      .map(({ slug, title }) => ({ path: `/pages/${slug}`, title })),
  ];
  const { contact } = settings;

  return {
    store: {
      name: settings.storeName,
      about: settings.shortDescription,
      today: toDhakaDay(now),
      openingHours: settings.businessHours,
      contact: { phone: contact.phone, email: contact.email, address: contact.address },
      help: settings.supportInfo,
      delivery: {
        charge: formatTaka(settings.deliveryCharge),
        freeFrom:
          settings.freeDeliveryThreshold === null
            ? null
            : formatTaka(settings.freeDeliveryThreshold),
        areas: settings.deliveryAreas.length > 0 ? [...settings.deliveryAreas] : 'everywhere',
        note: settings.deliveryNote,
      },
      payment: {
        cashOnDelivery: settings.acceptsCashOnDelivery,
        card: settings.acceptsCardPayment && gateway !== null,
      },
      ordering: {
        isOpen: settings.isAcceptingOrders,
        pausedMessage: settings.isAcceptingOrders ? null : settings.pausedMessage,
        smallestOrder:
          settings.minimumOrderAmount === null ? null : formatTaka(settings.minimumOrderAmount),
      },
      categories: categories.map(({ title }) => title),
      pages: linkList,
      ownerNotes: assistant?.notes ?? null,
      faqs: assistant?.faqs.map(({ question, answer }) => ({ question, answer })) ?? [],
      style: {
        assistantName: assistant?.name ?? DEFAULT_ASSISTANT_NAME,
        tone: assistant?.tone ?? 'friendly',
        language: assistant?.language ?? 'auto',
      },
    },
    links: new Map(linkList.map((link) => [link.path, link])),
  };
}

/** Keeps the links that the shop offered, without repeats. */
export function pickLinks(paths: string[], links: Map<string, AssistantLink>): AssistantLink[] {
  return [...new Set(paths)].flatMap((path) => links.get(path) ?? []).slice(0, 3);
}
