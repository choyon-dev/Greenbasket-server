import type { Response } from 'express';
import type { ErrorDetail } from '../errors/app-error.js';
import { createPageMeta, type Page, type PageRequest } from './pagination.js';

/** A single result has the shape `{ data }`. */
export function sendData(res: Response, data: unknown, status = 200): void {
  res.status(status).json({ data });
}

/** A list has the shape `{ data, meta }`. */
export function sendPage(res: Response, request: PageRequest, page: Page<unknown>): void {
  res.json({ data: page.items, meta: createPageMeta(request, page.totalItems) });
}

/** Every failed response has the shape `{ error: { code, message, details? } }`. */
export function sendError(
  res: Response,
  status: number,
  error: { code: string; message: string; details?: ErrorDetail[] },
): void {
  res.status(status).json({ error });
}
