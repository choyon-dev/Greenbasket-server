export interface AssistantProduct {
  id: string;
  name: string;
  unit: string;
  category: string;
  /** Formatted for reading, for example "৳120". */
  price: string;
  isInStock: boolean;
}

export interface AssistantRequest {
  storeName: string;
  question: string;
  matches: AssistantProduct[];
  others: AssistantProduct[];
}

/** Output of a language model. It is untrusted text, and the IDs may be invented. */
export interface AssistantAnswer {
  reply: string;
  productIds: string[];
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
  storeName: string;
  today: string;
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
