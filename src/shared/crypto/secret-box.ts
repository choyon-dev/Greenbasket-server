import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const VERSION = 'v1';
const IV_BYTES = 12;
const TAG_BYTES = 16;

/**
 * Encrypts text so that it can be stored in the database. The context, for example the name of the
 * record, is needed again to decrypt. A value that was copied to another record is then useless.
 */
export function encryptText(text: string, key: Buffer, context: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(Buffer.from(context));
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return [
    VERSION,
    ...[iv, cipher.getAuthTag(), encrypted].map((part) => part.toString('base64url')),
  ].join('.');
}

/** Throws when the key or the context is different, or when the value was changed. */
export function decryptText(box: string, key: Buffer, context: string): string {
  const [version, iv, tag, encrypted] = box.split('.');
  if (version !== VERSION || !iv || !tag || encrypted === undefined) {
    throw new Error('Unknown format of an encrypted value');
  }
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(iv, 'base64url'), {
    authTagLength: TAG_BYTES,
  });
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}
