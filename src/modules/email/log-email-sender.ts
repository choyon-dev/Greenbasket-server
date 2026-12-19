import type { Logger } from '../../config/logger.js';
import type { EmailSender } from './email-sender.js';

/**
 * Writes emails to the log instead of sending them. For local development only: the text contains
 * links that give access to an account.
 */
export function createLogEmailSender(logger: Logger): EmailSender {
  return {
    isSimulated: true,
    send(email) {
      logger.info({ email }, 'Email (not sent, development only)');
      return Promise.resolve();
    },
  };
}
