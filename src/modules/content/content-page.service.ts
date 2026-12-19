import type { QueryFilter, Types } from 'mongoose';
import { getNextPosition, savePositions } from '../../shared/database/positions.js';
import { notFound } from '../../shared/errors/app-error.js';
import { getSkip, type Page, type PageRequest } from '../../shared/http/pagination.js';
import { createSearchFilter } from '../../shared/text/search.js';
import { generateSlug } from '../../shared/validation/common-schemas.js';
import { UserModel } from '../users/user.model.js';
import {
  ContentPageModel,
  type ContentKind,
  type ContentPage,
  type ContentPageDocument,
} from './content-page.model.js';
import type {
  AdminContentQuery,
  CreateContentInput,
  UpdateContentInput,
} from './content-page.schema.js';

/** Arranged pages first by their place. The title decides while nobody has arranged them. */
const PAGE_ORDER = { position: 1, title: 1 } as const;
const POST_ORDER = { publishedAt: -1, _id: -1 } as const;

/** The one definition of what visitors may read. */
function getPublicFilter(kind: ContentKind, now = new Date()): QueryFilter<ContentPage> {
  return { kind, isPublished: true, ...(kind === 'post' && { publishedAt: { $lte: now } }) };
}

export function listPublicPages(): Promise<ContentPageDocument[]> {
  return ContentPageModel.find(getPublicFilter('page')).sort(PAGE_ORDER);
}

export async function listPublicPosts(request: PageRequest): Promise<Page<ContentPageDocument>> {
  const filter = getPublicFilter('post');
  const [items, totalItems] = await Promise.all([
    ContentPageModel.find(filter).sort(POST_ORDER).skip(getSkip(request)).limit(request.limit),
    ContentPageModel.countDocuments(filter),
  ]);
  return { items, totalItems };
}

export async function hasPublicPosts(): Promise<boolean> {
  return (await ContentPageModel.exists(getPublicFilter('post'))) !== null;
}

export async function getPublicContent(
  kind: ContentKind,
  slug: string,
): Promise<ContentPageDocument> {
  const content = await ContentPageModel.findOne({ $and: [getPublicFilter(kind), { slug }] });
  if (!content) throw notFound(`This ${kind} is not available.`);
  return content;
}

export async function listContentForAdmin(
  kind: ContentKind,
  query: AdminContentQuery,
): Promise<Page<ContentPageDocument>> {
  const filter: QueryFilter<ContentPage> = {
    kind,
    ...createSearchFilter<ContentPage>(query.search, ['title']),
  };
  const [items, totalItems] = await Promise.all([
    ContentPageModel.find(filter)
      .sort(kind === 'page' ? PAGE_ORDER : { createdAt: -1, _id: -1 })
      .skip(getSkip(query))
      .limit(query.limit),
    ContentPageModel.countDocuments(filter),
  ]);
  return { items, totalItems };
}

export async function getContentForAdmin(
  kind: ContentKind,
  id: string,
): Promise<ContentPageDocument> {
  const content = await ContentPageModel.findOne({ _id: id, kind });
  if (!content) throw notFound(`This ${kind} does not exist.`);
  return content;
}

/** A post without a date appears at the moment in which it is published. */
function setPublicationDate(content: ContentPageDocument): void {
  if (content.kind === 'post' && content.isPublished) content.publishedAt ??= new Date();
}

export async function createContent(
  kind: ContentKind,
  input: CreateContentInput,
  authorId: Types.ObjectId,
): Promise<ContentPageDocument> {
  const content = new ContentPageModel({
    ...input,
    kind,
    slug: input.slug ?? generateSlug(input.title),
    position: kind === 'page' ? await getNextPosition(ContentPageModel, { kind }) : null,
    authorId,
  });
  setPublicationDate(content);
  return content.save();
}

export async function updateContent(
  kind: ContentKind,
  id: string,
  input: UpdateContentInput,
): Promise<ContentPageDocument> {
  const content = await getContentForAdmin(kind, id);
  content.set(input);
  setPublicationDate(content);
  return content.save();
}

export async function deleteContent(kind: ContentKind, id: string): Promise<ContentPageDocument> {
  const deleted = await ContentPageModel.findOneAndDelete({ _id: id, kind });
  if (!deleted) throw notFound(`This ${kind} does not exist.`);
  return deleted;
}

export function arrangePages(ids: string[]): Promise<void> {
  return savePositions(ContentPageModel, { kind: 'page' }, ids);
}

export function toPublicPageLink({ title, slug, showInFooter }: ContentPageDocument) {
  return { title, slug, showInFooter };
}

export function toPublicPage({ title, slug, body, updatedAt }: ContentPageDocument) {
  return { title, slug, body, updatedAt };
}

export function toPublicPostSummary(post: ContentPageDocument) {
  const { title, slug, excerpt, coverImageUrl, publishedAt } = post;
  return { title, slug, excerpt, coverImageUrl, publishedAt };
}

export async function describePublicPost(post: ContentPageDocument) {
  const author = await UserModel.findById(post.authorId);
  return { ...toPublicPostSummary(post), body: post.body, authorName: author?.name ?? null };
}

export function toAdminContent(content: ContentPageDocument) {
  const shared = {
    id: content.id,
    title: content.title,
    slug: content.slug,
    body: content.body,
    isPublished: content.isPublished,
    updatedAt: content.updatedAt,
  };
  if (content.kind === 'page') return { ...shared, showInFooter: content.showInFooter };
  const { excerpt, coverImageUrl, publishedAt } = content;
  return { ...shared, excerpt, coverImageUrl, publishedAt };
}
