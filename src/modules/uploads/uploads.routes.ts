import { Router } from 'express';
import { AppError } from '../../shared/errors/app-error.js';
import { sendData } from '../../shared/http/responses.js';
import { requireService, type Services } from '../integrations/services.js';
import { readImage } from './read-image.js';

export function createUploadsRouter(services: Services): Router {
  const router = Router();

  router.post('/images', async (req, res) => {
    const imageStorage = requireService(
      await services.getImageStorage(),
      'Image uploads are not configured. You can use an image address instead.',
    );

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
