export interface PageRequest {
  page: number;
  limit: number;
}

export interface Page<Item> {
  items: Item[];
  totalItems: number;
}

export function getSkip({ page, limit }: PageRequest): number {
  return (page - 1) * limit;
}

export function createPageMeta({ page, limit }: PageRequest, totalItems: number) {
  return { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) };
}
