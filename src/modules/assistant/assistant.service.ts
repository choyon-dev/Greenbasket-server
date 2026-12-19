import type { Logger } from '../../config/logger.js';
import { AppError } from '../../shared/errors/app-error.js';
import { CategoryModel } from '../categories/category.model.js';
import { getVisibleProductFilter } from '../products/catalogue.service.js';
import { toPublicProduct } from '../products/product.mapper.js';
import { ProductModel, type ProductDocument } from '../products/product.model.js';
import { getStoreName } from '../settings/settings.service.js';
import {
  AssistantQuotaError,
  type AssistantAnswer,
  type AssistantModel,
  type AssistantProduct,
  type AssistantRequest,
} from './assistant-model.js';
import { selectProducts, type SearchableProduct } from './product-finder.js';
import { redactPersonalData } from './redact.js';

/** One store has a small catalogue, so it is searched in memory. The limit bounds the work. */
const MAX_CATALOGUE_SIZE = 2000;
const MAX_CARDS = 8;

const priceFormat = new Intl.NumberFormat('en-BD', { maximumFractionDigits: 2 });

async function askModel(
  model: AssistantModel,
  logger: Logger,
  request: AssistantRequest,
): Promise<AssistantAnswer> {
  try {
    return await model.answer(request);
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

/** Reads the products again, so that cards show the current price and stock. */
async function loadCards(productIds: string[]): Promise<ProductDocument[]> {
  const products = await ProductModel.find({
    $and: [await getVisibleProductFilter(), { _id: { $in: productIds } }],
  });
  const productsById = new Map(products.map((product) => [product.id, product]));
  return productIds.flatMap((id) => productsById.get(id) ?? []);
}

export async function answerQuestion(model: AssistantModel, logger: Logger, question: string) {
  const [products, categories, storeName] = await Promise.all([
    ProductModel.find(await getVisibleProductFilter())
      .sort({ createdAt: -1, _id: -1 })
      .limit(MAX_CATALOGUE_SIZE),
    CategoryModel.find({ isActive: true }),
    getStoreName(),
  ]);
  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]));
  const productsById = new Map(products.map((product) => [product.id, product]));

  const { matches, others } = selectProducts(
    question,
    products.map((product) => ({
      id: product.id,
      name: product.name,
      description: product.description,
      categoryId: product.categoryId.toString(),
      categoryName: categoryNames.get(product.categoryId.toString()) ?? '',
      stock: product.stock,
    })),
  );

  const describe = ({ id, name, categoryName, stock }: SearchableProduct): AssistantProduct[] => {
    const product = productsById.get(id);
    if (!product) return [];
    return [
      {
        id,
        name,
        unit: product.unit,
        category: categoryName,
        price: `৳${priceFormat.format(product.sellingPrice / 100)}`,
        isInStock: stock > 0,
      },
    ];
  };

  const answer = await askModel(model, logger, {
    storeName,
    question: redactPersonalData(question),
    matches: matches.flatMap(describe),
    others: others.flatMap(describe),
  });

  // Only products that were offered to the model may become cards.
  const offeredIds = new Set([...matches, ...others].map(({ id }) => id));
  const cardIds = [...new Set(answer.productIds)]
    .filter((id) => offeredIds.has(id))
    .slice(0, MAX_CARDS);
  const cards = await loadCards(cardIds);

  return { reply: answer.reply, products: cards.map(toPublicProduct) };
}
