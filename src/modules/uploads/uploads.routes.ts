import { Router } from 'express';
import { AppError } from '../../shared/errors/app-error.js';
import { sendData } from '../../shared/http/responses.js';
import type { ImageStorage } from './image-storage.js';
import { readImage } from './read-image.js';

export function createUploadsRouter(imageStorage: ImageStorage | null): Router {
  const router = Router();

  router.post('/images', async (req, res) => {
    if (!imageStorage) {
      throw new AppError(503, 'FEATURE_UNAVAILABLE', 'Image uploads are not configured.');
    }

    const content = await readImage(req, res);
    try {
      sendData(res, { url: await imageStorage.upload(content) }, 201);
    } catch (error) {
      req.log.error({ err: error }, 'Image upload failed');
      throw new AppError(502, 'UPLOAD_FAILED', 'The image could not be saved. Please try again.');
    }
  });

  return router;
}
