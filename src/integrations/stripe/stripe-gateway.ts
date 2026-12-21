import Stripe from 'stripe';
import type { StripeConfig } from '../../config/integration-schemas.js';
import type {
  PaymentGateway,
  RefundResult,
  SessionDetails,
} from '../../modules/payments/payment-gateway.js';

const CURRENCY = 'bdt';
const REQUEST_TIMEOUT_MS = 15_000;

/** The shortest lifetime that Stripe allows is 30 minutes. One more absorbs clock differences. */
const SESSION_LIFETIME_SECONDS = 31 * 60;

/**
 * Stripe refuses very small payments, depending on the exchange rate, and amounts with more than
 * eight digits: ৳100 to ৳999,999.99.
 */
const LIMITS = { min: 100_00, max: 999_999_99 };

function getId(value: string | { id: string } | null): string | null {
  return typeof value === 'string' ? value : (value?.id ?? null);
}

function isElevatedRisk(session: Stripe.Checkout.Session): boolean {
  const intent = session.payment_intent;
  if (!intent || typeof intent === 'string') return false;
  const charge = intent.latest_charge;
  if (!charge || typeof charge === 'string') return false;
  const level = charge.outcome?.risk_level;
  return level === 'elevated' || level === 'highest';
}

function toRefundResult({ id, status }: Stripe.Refund): RefundResult {
  return { reference: id, isCompleted: status === 'succeeded' };
}

export function createStripeGateway(
  config: StripeConfig,
  clientUrl: string,
  fetchFn?: typeof fetch,
): PaymentGateway {
  const stripe = new Stripe(config.STRIPE_SECRET_KEY, {
    timeout: REQUEST_TIMEOUT_MS,
    telemetry: false,
    ...(fetchFn && { httpClient: Stripe.createFetchHttpClient(fetchFn) }),
  });

  return {
    limits: LIMITS,

    async createSession({ transactionId, orderId, orderNumber, customerEmail, amount }) {
      const resultUrl = `${clientUrl}/payment/result/${orderId}`;
      const session = await stripe.checkout.sessions.create(
        {
          mode: 'payment',
          // Cards are confirmed at once. Slower methods would outlive the stock reservation.
          allowed_payment_method_types: ['card'],
          client_reference_id: transactionId,
          customer_email: customerEmail,
          expires_at: Math.floor(Date.now() / 1000) + SESSION_LIFETIME_SECONDS,
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: CURRENCY,
                unit_amount: amount,
                product_data: { name: `Order ${orderNumber}` },
              },
            },
          ],
          success_url: resultUrl,
          // Only changes the words of the page. Whether anything was paid, the server asks Stripe.
          cancel_url: `${resultUrl}?outcome=cancelled`,
        },
        { idempotencyKey: transactionId },
      );
      if (!session.url) throw new Error('Stripe returned no payment page');
      return { sessionId: session.id, url: session.url };
    },

    async getSession(sessionId): Promise<SessionDetails> {
      const session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ['payment_intent.latest_charge'],
      });
      const isPaid = session.payment_status === 'paid';
      return {
        state: isPaid ? 'paid' : session.status === 'open' ? 'open' : 'closed',
        url: session.url,
        transactionId: session.client_reference_id,
        paymentReference: getId(session.payment_intent),
        amount: session.amount_total ?? 0,
        currency: (session.currency ?? '').toUpperCase(),
        isHighRisk: isElevatedRisk(session),
      };
    },

    async closeSession(sessionId) {
      await stripe.checkout.sessions.expire(sessionId);
    },

    async refund(paymentReference, amount) {
      // Finds a refund that is on its way, or that was made in the Stripe dashboard.
      const { data: refunds } = await stripe.refunds.list({ payment_intent: paymentReference });
      const existing = refunds.find(
        (refund) =>
          refund.amount === amount &&
          (refund.status === 'succeeded' || refund.status === 'pending'),
      );
      if (existing) return toRefundResult(existing);

      const refund = await stripe.refunds.create(
        { payment_intent: paymentReference, amount },
        // Two clicks at once give one refund. After a failed refund, the key is a new one.
        { idempotencyKey: `refund-${paymentReference}-${refunds.length}` },
      );
      if (refund.status === 'failed' || refund.status === 'canceled') {
        throw new Error(`Stripe could not refund: ${refund.failure_reason ?? refund.status}`);
      }
      return toRefundResult(refund);
    },

    readNotification(body, signature) {
      if (!config.STRIPE_WEBHOOK_SECRET) throw new Error('STRIPE_WEBHOOK_SECRET is not set');
      const event = stripe.webhooks.constructEvent(body, signature, config.STRIPE_WEBHOOK_SECRET);
      return event.type.startsWith('checkout.session.')
        ? (event.data.object as Stripe.Checkout.Session).id
        : null;
    },
  };
}
