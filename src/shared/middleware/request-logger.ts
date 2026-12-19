import type { Request, RequestHandler } from 'express';
import { pinoHttp } from 'pino-http';
import type { Logger } from '../../config/logger.js';

interface SerializedRequest {
  id: unknown;
  method: string;
  url: string;
  raw: Request;
}

/**
 * Logs what is needed to follow a request. Query values and headers are left out, because they
 * can contain emails, phone numbers and tokens.
 */
export function createRequestLogger(logger: Logger): RequestHandler {
  return pinoHttp({
    logger,
    serializers: {
      req: ({ id, method, url, raw }: SerializedRequest) => ({
        id,
        method,
        path: url.split('?')[0],
        ip: raw.ip,
      }),
      res: ({ statusCode }: { statusCode: number }) => ({ statusCode }),
    },
  });
}
