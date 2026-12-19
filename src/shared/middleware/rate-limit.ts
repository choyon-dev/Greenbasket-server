import type { Request } from 'express';
import {
  ipKeyGenerator,
  rateLimit,
  type Options,
  type RateLimitRequestHandler,
} from 'express-rate-limit';
import { sendError } from '../http/responses.js';

interface RateLimitOptions extends Pick<Partial<Options>, 'skip' | 'skipSuccessfulRequests'> {
  windowMinutes: number;
  limit: number;
}

/** People behind one shared address must not use up each other's limit once they sign in. */
function getClientKey(req: Request): string {
  return req.user ? `user:${req.user.id}` : `ip:${ipKeyGenerator(req.ip ?? '')}`;
}

/**
 * Counts requests per user when mounted after `authenticate`, otherwise per IP address.
 * Each call returns an independent counter.
 */
export function createRateLimiter({
  windowMinutes,
  limit,
  ...options
}: RateLimitOptions): RateLimitRequestHandler {
  return rateLimit({
    ...options,
    windowMs: windowMinutes * 60_000,
    limit,
    keyGenerator: getClientKey,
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
