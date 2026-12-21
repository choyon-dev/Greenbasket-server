import mongoose, { type ClientSession, type QueryFilter, type Types } from 'mongoose';
import { AppError, conflict, notFound } from '../../shared/errors/app-error.js';
import { getSkip, type Page, type PageRequest } from '../../shared/http/pagination.js';
import { OrderModel } from '../orders/order.model.js';
import { findVisibleProducts } from '../products/catalogue.service.js';
import { ProductModel } from '../products/product.model.js';
import { UserModel } from '../users/user.model.js';
import { ReviewModel, type Review, type ReviewDocument } from './review.model.js';
import type { AdminReviewQuery, DecideReviewInput, WriteReviewInput } from './review.schema.js';

/** Average and count are stored on the product, because every product card shows them. */
async function updateRating(productId: Types.ObjectId, session: ClientSession): Promise<void> {
  const [rating] = await ReviewModel.aggregate<{ average: number; count: number }>([
    { $match: { productId, status: 'approved' } },
    { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]).session(session);

  await ProductModel.updateOne(
    { _id: productId },
    {
      ratingAverage: rating ? Math.round(rating.average * 10) / 10 : null,
      ratingCount: rating?.count ?? 0,
    },
    { session, timestamps: false },
  );
}

async function findReviews(
  filter: QueryFilter<Review>,
  request: PageRequest,
): Promise<Page<ReviewDocument>> {
  const [items, totalItems] = await Promise.all([
    ReviewModel.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip(getSkip(request))
      .limit(request.limit),
    ReviewModel.countDocuments(filter),
  ]);
  return { items, totalItems };
}

async function findNames(customerIds: Types.ObjectId[]): Promise<Map<string, string>> {
  const customers = await UserModel.find({ _id: { $in: customerIds } }).select('name');
  return new Map(customers.map(({ id, name }) => [id, name]));
}

const getFirstName = (names: Map<string, string>, customerId: Types.ObjectId) =>
  names.get(customerId.toString())?.split(' ')[0] ?? null;

/** Fewer would look like a selection, not like the voice of the customers. */
const MIN_HOME_REVIEWS = 3;
const MAX_HOME_REVIEWS = 6;

/**
 * The newest approved reviews with a text, about products that customers can see, whatever their
 * rating. With all approved reviews of the store for the average. Empty while there are too few.
 */
export async function listHomeReviews() {
  const recent = await ReviewModel.find({ status: 'approved', text: { $ne: '' } })
    .sort({ updatedAt: -1, _id: -1 })
    // Some may be about products that are hidden by now.
    .limit(MAX_HOME_REVIEWS * 3);
  const products = await findVisibleProducts([
    ...new Set(recent.map(({ productId }) => productId.toString())),
  ]);
  const reviews = recent
    .flatMap((review) => {
      const product = products.find(({ _id }) => _id.equals(review.productId));
      return product ? [{ review, product }] : [];
    })
    .slice(0, MAX_HOME_REVIEWS);
  if (reviews.length < MIN_HOME_REVIEWS) return { items: [], summary: null };

  const [names, [summary]] = await Promise.all([
    findNames(reviews.map(({ review }) => review.customerId)),
    ReviewModel.aggregate<{ average: number; count: number }>([
      { $match: { status: 'approved' } },
      { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]),
  ]);
  return {
    items: reviews.map(({ review, product }) => ({
      id: review.id,
      rating: review.rating,
      text: review.text,
      customerName: getFirstName(names, review.customerId),
      date: review.updatedAt,
      product: {
        name: product.name,
        slug: product.slug,
        categoryId: product.categoryId.toString(),
      },
    })),
    summary: summary && {
      average: Math.round(summary.average * 10) / 10,
      count: summary.count,
    },
  };
}

/** Approved reviews with the first name of the customer only. */
export async function listPublicReviews(productId: Types.ObjectId, request: PageRequest) {
  const { items, totalItems } = await findReviews({ productId, status: 'approved' }, request);
  const names = await findNames(items.map(({ customerId }) => customerId));
  return {
    totalItems,
    items: items.map(({ id, rating, text, customerId, updatedAt }) => ({
      id: id,
      rating,
      text,
      customerName: getFirstName(names, customerId),
      date: updatedAt,
    })),
  };
}

async function hasReceived(customerId: Types.ObjectId, productId: string): Promise<boolean> {
  const order = await OrderModel.exists({
    customerId,
    status: 'delivered',
    'items.productId': productId,
  });
  return order !== null;
}

export function toOwnReview({ rating, text, status }: ReviewDocument) {
  return { rating, text, status };
}

/** What the customer wrote about a product, and whether the customer may write. */
export async function getOwnReview(customerId: Types.ObjectId, productId: string) {
  const [review, canReview] = await Promise.all([
    ReviewModel.findOne({ customerId, productId }),
    hasReceived(customerId, productId),
  ]);
  return { canReview, review: review && toOwnReview(review) };
}

/** Writes the one review of this customer, or changes it. Staff read it before others can. */
export async function writeReview(
  customerId: Types.ObjectId,
  productId: string,
  input: WriteReviewInput,
): Promise<ReviewDocument> {
  const [product] = await findVisibleProducts([productId]);
  if (!product) throw notFound('This product is not available.');
  if (!(await hasReceived(customerId, productId))) {
    throw new AppError(
      403,
      'REVIEW_NOT_ALLOWED',
      'You can review a product after it was delivered to you.',
    );
  }

  return mongoose.connection.transaction(async (session) => {
    const review = await ReviewModel.findOne({ customerId, productId }, undefined, { session });
    if (!review) {
      return new ReviewModel({ ...input, customerId, productId }).save({ session });
    }
    review.set({ ...input, status: 'waiting', revision: review.revision + 1 });
    await review.save({ session });
    await updateRating(review.productId, session);
    return review;
  });
}

async function describeReviews(reviews: ReviewDocument[]) {
  const [names, products] = await Promise.all([
    findNames(reviews.map(({ customerId }) => customerId)),
    ProductModel.find({ _id: { $in: reviews.map(({ productId }) => productId) } }),
  ]);
  const productNames = new Map(products.map(({ id, name }) => [id, name]));

  return reviews.map((review) => ({
    id: review.id,
    productId: review.productId.toString(),
    productName: productNames.get(review.productId.toString()) ?? null,
    customerId: review.customerId.toString(),
    customerName: names.get(review.customerId.toString()) ?? null,
    rating: review.rating,
    text: review.text,
    status: review.status,
    revision: review.revision,
    date: review.updatedAt,
  }));
}

export async function listReviewsForAdmin({ status, ...request }: AdminReviewQuery) {
  const { items, totalItems } = await findReviews(status ? { status } : {}, request);
  return { items: await describeReviews(items), totalItems };
}

/** Staff approve or reject a review. They cannot change what the customer wrote. */
export async function decideReview(id: string, { status, revision }: DecideReviewInput) {
  const review = await mongoose.connection.transaction(async (session) => {
    const current = await ReviewModel.findById(id, undefined, { session });
    if (!current) throw notFound('This review does not exist.');
    if (current.revision !== revision) {
      throw conflict(
        'The customer has changed this review. Please read it again.',
        'REVIEW_CHANGED',
      );
    }
    // The date of a review is the day on which the customer wrote it.
    current.status = status;
    await current.save({ session, timestamps: false });
    await updateRating(current.productId, session);
    return current;
  });
  const [description] = await describeReviews([review]);
  if (!description) throw notFound('This review does not exist.');
  return description;
}
