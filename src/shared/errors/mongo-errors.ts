import { mongo } from 'mongoose';

const DUPLICATE_KEY_CODE = 11000;

export function isDuplicateKeyError(error: unknown): error is mongo.MongoServerError {
  return error instanceof mongo.MongoServerError && error.code === DUPLICATE_KEY_CODE;
}

/** The fields of the unique index that rejected the write. */
export function getDuplicateFields(error: mongo.MongoServerError): string[] {
  const keyPattern: unknown = error.keyPattern;
  return typeof keyPattern === 'object' && keyPattern !== null ? Object.keys(keyPattern) : [];
}
