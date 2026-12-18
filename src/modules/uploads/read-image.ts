import { promisify } from 'node:util';
import type { Request, Response } from 'express';
import { fileTypeFromBuffer } from 'file-type';
import multer, { MulterError } from 'multer';
import { AppError } from '../../shared/errors/app-error.js';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const parseForm = promisify<Request, Response>(
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 0 },
  }).single('image'),
);

const invalidForm = () => new AppError(400, 'BAD_REQUEST', 'Send one file in the field "image".');

/** Reads the uploaded file into memory and checks its real content, not its name or header. */
export async function readImage(req: Request, res: Response): Promise<Buffer> {
  try {
    await parseForm(req, res);
  } catch (error) {
    if (!(error instanceof MulterError)) throw error;
    if (error.code !== 'LIMIT_FILE_SIZE') throw invalidForm();
    throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'The image must be 2 MB or smaller.');
  }

  if (!req.file) throw invalidForm();

  const type = await fileTypeFromBuffer(req.file.buffer);
  if (!type || !ALLOWED_TYPES.has(type.mime)) {
    throw new AppError(415, 'UNSUPPORTED_IMAGE', 'Use a JPEG, PNG or WebP image.');
  }
  return req.file.buffer;
}
