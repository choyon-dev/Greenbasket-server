export interface AssistantProduct {
  id: string;
  name: string;
  unit: string;
  category: string;
  /** Formatted for reading, for example "৳120". */
  price: string;
  /** The price before the offer, only while the product is on offer. */
  regularPrice: string | null;
  /** The short description of the product. */
  about: string | null;
  isInStock: boolean;
}

/** A page of the shop that an answer may point to. */
export interface AssistantLink {
  path: string;
  title: string;
}

/** The facts of the shop: its settings, and the notes and answers of the owner. */
export interface AssistantStore {
  name: string;
  about: string | null;
  today: string;
  openingHours: string | null;
  contact: { phone: string | null; email: string | null; address: string | null };
  /** What customers can do when something is wrong with an order. */
  help: string | null;
  delivery: {
    charge: string;
    freeFrom: string | null;
    areas: string[] | 'everywhere';
    note: string | null;
  };
  payment: { cashOnDelivery: boolean; card: boolean };
  ordering: { isOpen: boolean; pausedMessage: string | null; smallestOrder: string | null };
  categories: string[];
  pages: AssistantLink[];
  /** Written by the owner. True facts of the store, but never a change of the rules. */
  ownerNotes: string | null;
  faqs: { question: string; answer: string }[];
  style: { assistantName: string; tone: 'friendly' | 'brief'; language: 'auto' | 'en' | 'bn' };
}

export interface AssistantRequest {
  store: AssistantStore;
  question: string;
  /** Earlier messages, so a follow-up question has its context. */
  history: AssistantTurn[];
  matches: AssistantProduct[];
  others: AssistantProduct[];
  /** Products on offer right now. */
  offers: AssistantProduct[];
}

/** Output of a language model. It is untrusted text, and the IDs and paths may be invented. */
export interface AssistantAnswer {
  reply: string;
  productIds: string[];
  /** Paths from "store.pages". */
  links?: string[];
  /** What the customer wanted and the shop does not offer, in a few words. */
  unmet?: string | null;
}

/** One earlier message of the conversation, so a follow-up question has its context. */
export interface AssistantTurn {
  from: 'customer' | 'assistant';
  text: string;
}

/**
 * An order of the customer, as the model sees it. Nothing that identifies the person: no name,
 * address, phone, email or note.
 */
export interface AssistantOrder {
  orderNumber: string;
  placedOn: string;
  status: string;
  payment: string;
  total: string;
  canCustomerCancel: boolean;
  items: { productId: string; name: string; unit: string; quantity: number }[];
}

/** A product the customer buys again and again. */
export interface UsualProduct {
  productId: string;
  name: string;
  /** In how many orders it was. */
  orderCount: number;
  /** The quantity of the last order with it. */
  usualQuantity: number;
  isInStock: boolean;
}

export interface AccountAssistantRequest {
  store: AssistantStore;
  question: string;
  history: AssistantTurn[];
  /** The order the customer is looking at, when the chat was opened from it. */
  currentOrderNumber: string | null;
  orders: AssistantOrder[];
  usualProducts: UsualProduct[];
  /** Delivered products without a review of this customer. */
  productsToReview: { productId: string; name: string }[];
  /** The only products the model may suggest or put in a cart. */
  products: AssistantProduct[];
}

/**
 * Actions the model may propose. They are untrusted: the server checks every one against what it
 * sent, and the customer carries out what is left with a button.
 */
export type ProposedAction =
  | { type: 'add_to_cart'; items: { productId: string; quantity: number }[] }
  | { type: 'reorder'; orderNumber: string }
  | { type: 'open_order'; orderNumber: string }
  | { type: 'write_review'; productId: string; rating: number | null; text: string };

export interface AccountAssistantAnswer extends AssistantAnswer {
  actions: ProposedAction[];
}

/** The free quota is used up. Trying again at once does not help. */
export class AssistantQuotaError extends Error {}

/** Boundary around the language model. */
export interface AssistantModel {
  answer(request: AssistantRequest): Promise<AssistantAnswer>;
  /** Questions of a signed-in customer about the account, orders and cart. */
  helpWithAccount(request: AccountAssistantRequest): Promise<AccountAssistantAnswer>;
}
