import { v2 as cloudinary } from 'cloudinary';
import type { CloudinaryConfig } from '../../config/integration-schemas.js';
import type { ImageStorage } from '../../modules/uploads/image-storage.js';

const UPLOAD_TIMEOUT_MS = 30_000;

export function createCloudinaryImageStorage(config: CloudinaryConfig): ImageStorage {
  const options = {
    cloud_name: config.CLOUDINARY_CLOUD_NAME,
    api_key: config.CLOUDINARY_API_KEY,
    api_secret: config.CLOUDINARY_API_SECRET,
    folder: 'greenbasket',
    resource_type: 'image',
    timeout: UPLOAD_TIMEOUT_MS,
  } as const;

  return {
    upload(content) {
      return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
          if (result) resolve(result.secure_url);
          else reject(new Error(`Cloudinary upload failed: ${error?.message ?? 'no result'}`));
        });
        stream.end(content);
      });
    },
  };
}
