import { z } from 'zod';
import type { SslcommerzConfig } from '../../config/env.js';
import type { PaymentGateway } from '../../modules/payments/payment-gateway.js';

const SANDBOX_URL = 'https://sandbox.sslcommerz.com';
const LIVE_URL = 'https://securepay.sslcommerz.com';
const REQUEST_TIMEOUT_MS = 15_000;
const CALLBACK_PATH = '/api/payments/sslcommerz';

const sessionSchema = z.object({
  GatewayPageURL: z.string().optional(),
  failedreason: z.string().optional(),
});

/** The provider sends numbers as text, and sometimes as numbers. */
const numericSchema = z.coerce.number();

const validationSchema = z.looseObject({ status: z.string() });

const paymentSchema = z.object({
  tran_id: z.string().trim(),
  bank_tran_id: z.string(),
  amount: numericSchema,
  currency_type: z.string(),
  risk_level: numericSchema.default(0),
});

function isPaid({ status }: { status: string }): boolean {
  return status === 'VALID' || status === 'VALIDATED';
}

const transactionListSchema = z.object({
  APIConnect: z.literal('DONE'),
  element: z
    .array(z.object({ status: z.string(), val_id: z.string().optional() }))
    .nullish()
    .transform((elements) => elements ?? []),
});

async function readJson<Data>(response: Response, schema: z.ZodType<Data>): Promise<Data> {
  if (!response.ok) throw new Error(`SSLCommerz answered with HTTP ${response.status}`);
  return schema.parse(await response.json());
}

export function createSslcommerzGateway(
  config: SslcommerzConfig,
  fetchFn: typeof fetch = fetch,
): PaymentGateway {
  const baseUrl = config.SSLCOMMERZ_IS_SANDBOX ? SANDBOX_URL : LIVE_URL;
  const callbackUrl = `${config.API_PUBLIC_URL}${CALLBACK_PATH}`;
  const credentials = {
    store_id: config.SSLCOMMERZ_STORE_ID,
    store_passwd: config.SSLCOMMERZ_STORE_PASSWORD,
  };

  async function query<Data>(
    file: string,
    params: Record<string, string>,
    schema: z.ZodType<Data>,
  ): Promise<Data> {
    const search = new URLSearchParams({ ...params, ...credentials, v: '1', format: 'json' });
    const response = await fetchFn(`${baseUrl}/validator/api/${file}?${search.toString()}`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return readJson(response, schema);
  }

  const verify: PaymentGateway['verify'] = async (validationId) => {
    const validation = await query(
      'validationserverAPI.php',
      { val_id: validationId },
      validationSchema,
    );
    if (!isPaid(validation)) return null;

    const payment = paymentSchema.parse(validation);
    return {
      transactionId: payment.tran_id,
      providerReference: payment.bank_tran_id,
      amount: Math.round(payment.amount * 100),
      currency: payment.currency_type,
      isHighRisk: payment.risk_level !== 0,
    };
  };

  return {
    verify,

    async createSession({ transactionId, amount, orderNumber, itemCount, customer }) {
      const body = new URLSearchParams({
        ...credentials,
        tran_id: transactionId,
        total_amount: (amount / 100).toFixed(2),
        currency: 'BDT',
        success_url: `${callbackUrl}/success`,
        fail_url: `${callbackUrl}/fail`,
        cancel_url: `${callbackUrl}/cancel`,
        ipn_url: `${callbackUrl}/ipn`,
        emi_option: '0',
        shipping_method: 'NO',
        num_of_item: String(itemCount),
        product_name: `Order ${orderNumber}`,
        product_category: 'Grocery',
        product_profile: 'general',
        cus_name: customer.name,
        cus_email: customer.email,
        cus_phone: customer.phone,
        cus_add1: customer.address,
        cus_city: customer.city,
        // Required by the provider, but we do not ask customers for a postcode.
        cus_postcode: 'N/A',
        cus_country: 'Bangladesh',
      });

      const response = await fetchFn(`${baseUrl}/gwprocess/v4/api.php`, {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const session = await readJson(response, sessionSchema);
      if (!session.GatewayPageURL) {
        throw new Error(`SSLCommerz refused the session: ${session.failedreason ?? 'no reason'}`);
      }
      return session.GatewayPageURL;
    },

    async findByTransactionId(transactionId) {
      const { element } = await query(
        'merchantTransIDvalidationAPI.php',
        { tran_id: transactionId },
        transactionListSchema,
      );
      const paid = element.find(isPaid);
      return paid?.val_id ? verify(paid.val_id) : null;
    },
  };
}
