import { Router } from 'express';
import { AppError } from '../../shared/errors/app-error.js';
import { sendData } from '../../shared/http/responses.js';
import { requireService, type Services } from '../integrations/services.js';
import { readImage } from './read-image.js';

export function createUploadsRouter(services: Services): Router {
  const router = Router();

  /** Lets the dashboard offer uploads only while an image service is connected. */
  router.get('/status', async (_req, res) => {
    sendData(res, { isAvailable: (await services.getImageStorage()) !== null });
  });

  router.post('/images', async (req, res) => {
    const imageStorage = requireService(
      await services.getImageStorage(),
      'Image uploads are off. Connect Cloudinary under Integrations, or use an image address.',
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
