import type { RequestHandler } from 'express';
import { forbidden } from '../errors/app-error.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Stops other websites from sending requests with a visitor's cookie. Browsers always name the
 * origin of such requests. This is a second barrier behind the SameSite setting of the cookie.
 */
export function createOriginCheck(allowedOrigin: string): RequestHandler {
  return (req, _res, next) => {
    const { origin } = req.headers;
    if (!SAFE_METHODS.has(req.method) && origin !== undefined && origin !== allowedOrigin) {
      throw forbidden('Requests from this website are not allowed.');
    }
    next();
  };
}
