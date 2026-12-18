import { rateLimit, type RateLimitRequestHandler } from 'express-rate-limit';
import { sendError } from '../http/responses.js';

interface RateLimitOptions {
  windowMinutes: number;
  limit: number;
}

/** Counts requests per client IP. Each call returns an independent counter. */
export function createRateLimiter({
  windowMinutes,
  limit,
}: RateLimitOptions): RateLimitRequestHandler {
  return rateLimit({
    windowMs: windowMinutes * 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      sendError(res, 429, {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please wait and try again.',
      });
    },
  });
}
