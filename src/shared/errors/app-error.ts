export interface ErrorDetail {
  field: string;
  message: string;
}

/** An expected failure whose message is safe to show to the client. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: ErrorDetail[],
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const unauthorized = (message = 'Please sign in to continue.') =>
  new AppError(401, 'UNAUTHORIZED', message);

export const forbidden = (message = 'You do not have permission to do this.') =>
  new AppError(403, 'FORBIDDEN', message);

export const notFound = (message = 'The requested resource was not found.') =>
  new AppError(404, 'NOT_FOUND', message);

export const conflict = (message: string, code = 'CONFLICT') => new AppError(409, code, message);

/** A value that has the right form, but cannot be accepted, for example the ID of nothing. */
export function invalidField(field: string, message: string): AppError {
  return new AppError(400, 'VALIDATION_ERROR', 'Please check the submitted values.', [
    { field, message },
  ]);
}
