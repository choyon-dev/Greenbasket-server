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

/** The free quota is used up. Trying again at once does not help. */
export class AssistantQuotaError extends Error {}

/** Boundary around the language model. */
export interface AssistantModel {
  answer(request: AssistantRequest): Promise<AssistantAnswer>;
}
