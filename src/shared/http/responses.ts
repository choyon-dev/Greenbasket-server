import type { Response } from 'express';
import type { ErrorDetail } from '../errors/app-error.js';

/** Every successful response has the shape `{ data }`. */
export function sendData(res: Response, data: unknown, status = 200): void {
  res.status(status).json({ data });
}

/** Every failed response has the shape `{ error: { code, message, details? } }`. */
export function sendError(
  res: Response,
  status: number,
  error: { code: string; message: string; details?: ErrorDetail[] },
): void {
  res.status(status).json({ error });
}
