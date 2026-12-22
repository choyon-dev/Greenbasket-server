import type { Logger } from '../../config/logger.js';
import { AppError } from '../../shared/errors/app-error.js';
import { formatTaka } from '../../shared/text/money.js';
import { listVisibleCategories } from '../categories/category.service.js';
import { findVisibleProducts, getVisibleProductFilter } from '../products/catalogue.service.js';
import { getCurrentPrice } from '../products/current-price.js';
import { toPublicProduct } from '../products/product.mapper.js';
import { ProductModel, type ProductDocument } from '../products/product.model.js';
import { getStoreName } from '../settings/settings.service.js';
import {
  AssistantQuotaError,
  type AssistantModel,
  type AssistantProduct,
} from './assistant-model.js';
import { selectProducts, type SearchableProduct } from './product-finder.js';
import { redactPersonalData } from './redact.js';

/** One store has a small catalogue, so it is searched in memory. The limit bounds the work. */
const MAX_CATALOGUE_SIZE = 2000;
const MAX_CARDS = 8;

/** Turns failures of the model into answers that the customer understands. */
export async function callModel<Answer>(
  logger: Logger,
  call: () => Promise<Answer>,
): Promise<Answer> {
  try {
    return await call();
  } catch (error) {
    logger.error({ err: error }, 'Assistant request failed');
    if (error instanceof AssistantQuotaError) {
      throw new AppError(
        503,
        'ASSISTANT_BUSY',
        'The assistant has reached its limit for now. Please try again later.',
      );
    }
    throw new AppError(
      502,
      'ASSISTANT_UNAVAILABLE',
      'The assistant cannot answer right now. Please try again.',
    );
  }
}

/** The facts of a product that the model may repeat. */
export function toAssistantProduct(
  product: ProductDocument,
  categoryName: string,
  now: Date,
): AssistantProduct {
  return {
    id: product.id,
    name: product.name,
    unit: product.unit,
    category: categoryName,
    price: formatTaka(getCurrentPrice(product, now)),
    isInStock: product.stock > 0,
  };
}

/** Every visible product, and the names of the categories, for the search in memory. */
export async function loadCatalogue() {
  const [products, categories] = await Promise.all([
    ProductModel.find(await getVisibleProductFilter())
      .sort({ createdAt: -1, _id: -1 })
      .limit(MAX_CATALOGUE_SIZE),
    listVisibleCategories(),
  ]);
  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]));
  const getCategoryName = (product: ProductDocument) =>
    categoryNames.get(product.categoryId.toString()) ?? '';
  const searchable: SearchableProduct[] = products.map((product) => ({
    id: product.id,
    name: product.name,
    description: product.description,
    categoryId: product.categoryId.toString(),
    categoryName: getCategoryName(product),
    stock: product.stock,
  }));
  return {
    products,
    productsById: new Map(products.map((product) => [product.id, product])),
    getCategoryName,
    searchable,
  };
}

export async function answerQuestion(model: AssistantModel, logger: Logger, question: string) {
  const [{ productsById, getCategoryName, searchable }, storeName] = await Promise.all([
    loadCatalogue(),
    getStoreName(),
  ]);
  const { matches, others } = selectProducts(question, searchable);

  const now = new Date();
  const describe = ({ id }: SearchableProduct): AssistantProduct[] => {
    const product = productsById.get(id);
    return product ? [toAssistantProduct(product, getCategoryName(product), now)] : [];
  };

  const answer = await callModel(logger, () =>
    model.answer({
      storeName,
      question: redactPersonalData(question),
      matches: matches.flatMap(describe),
      others: others.flatMap(describe),
    }),
  );

  // Only products that were offered to the model may become cards.
  const offeredIds = new Set([...matches, ...others].map(({ id }) => id));
  const cardIds = [...new Set(answer.productIds)]
    .filter((id) => offeredIds.has(id))
    .slice(0, MAX_CARDS);
  const cards = await findVisibleProducts(cardIds);

  return { reply: answer.reply, products: cards.map(toPublicProduct), actions: [] };
}
