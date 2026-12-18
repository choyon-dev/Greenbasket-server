import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Error as MongooseError } from 'mongoose';
import { ZodError } from 'zod';
import { AppError, conflict, notFound } from '../errors/app-error.js';
import { getDuplicateFields, isDuplicateKeyError } from '../errors/mongo-errors.js';
import { sendError } from '../http/responses.js';

export const handleUnknownRoute: RequestHandler = () => {
  throw notFound('This API route does not exist.');
};

/** Express marks body-parser failures (bad JSON, oversized body) with a 4xx status. */
function getClientErrorStatus(error: unknown): number | undefined {
  if (!(error instanceof Error) || !('status' in error)) return undefined;
  const { status } = error;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined;
}

function toAppError(error: unknown): AppError | undefined {
  if (error instanceof AppError) return error;

  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return new AppError(400, 'VALIDATION_ERROR', 'Please check the submitted values.', details);
  }

  if (isDuplicateKeyError(error)) {
    const details = getDuplicateFields(error).map((field) => ({
      field,
      message: 'This value is already in use.',
    }));
    return new AppError(409, 'CONFLICT', 'A record with the same value already exists.', details);
  }

  if (error instanceof MongooseError.VersionError) {
    return conflict('This record was changed by someone else. Reload it and try again.');
  }

  const status = getClientErrorStatus(error);
  if (status === 413) {
    return new AppError(413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.');
  }
  if (status !== undefined) {
    return new AppError(status, 'BAD_REQUEST', 'The request could not be read.');
  }

  return undefined;
}

// Express recognises an error handler by its four parameters.
export const handleError: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const appError = toAppError(error);
  if (appError) {
    const { status, code, message, details } = appError;
    sendError(res, status, { code, message, details });
    return;
  }

  req.log.error({ err: error }, 'Unhandled error');
  sendError(res, 500, {
    code: 'INTERNAL_ERROR',
    message: 'Something went wrong. Please try again.',
  });
};
