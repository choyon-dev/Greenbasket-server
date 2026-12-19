import type { BrevoConfig } from '../../config/integration-schemas.js';
import type { EmailSender } from '../../modules/email/email-sender.js';

const API_URL = 'https://api.brevo.com/v3/smtp/email';
const REQUEST_TIMEOUT_MS = 10_000;

/** Uses the HTTP API, because free hosting plans often block SMTP. */
export function createBrevoEmailSender(
  config: BrevoConfig,
  fetchFn: typeof fetch = fetch,
): EmailSender {
  return {
    async send({ fromName, to, subject, text }) {
      const response = await fetchFn(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'api-key': config.BREVO_API_KEY },
        body: JSON.stringify({
          sender: { name: fromName, email: config.EMAIL_FROM },
          to: [{ email: to }],
          subject,
          textContent: text,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`Brevo answered with HTTP ${response.status}`);
    },
  };
}
