import { asTaka, asText, asYesNo, describeChanges } from '../activity/describe-changes.js';
import type { toAdminProduct } from './product.mapper.js';

const LOGGED_FIELDS = {
  name: { label: 'Name', format: asText },
  slug: { label: 'Web address', format: asText },
  shortDescription: { label: 'Short description', format: asText },
  description: { label: 'Description' },
  categoryId: { label: 'Category' },
  images: { label: 'Images' },
  cutoutUrl: { label: 'Picture without background' },
  sku: { label: 'SKU', format: asText },
  unit: { label: 'Unit', format: asText },
  regularPrice: { label: 'Regular price', format: asTaka },
  sellingPrice: { label: 'Selling price', format: asTaka },
  offerFrom: { label: 'Offer from', format: asText },
  offerUntil: { label: 'Offer until', format: asText },
  lowStockThreshold: { label: 'Low stock from', format: asText },
  isPublished: { label: 'Published', format: asYesNo },
  isActive: { label: 'For sale', format: asYesNo },
  isArchived: { label: 'Archived', format: asYesNo },
};

type AdminProduct = ReturnType<typeof toAdminProduct>;

/** The changed fields of a product in readable text, for the activity log. */
export function describeProductChanges(before: AdminProduct, after: AdminProduct) {
  return describeChanges(before, after, LOGGED_FIELDS);
}
