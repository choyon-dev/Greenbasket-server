export interface SessionRequest {
  /** Our own ID of the attempt. It comes back with the payment. */
  transactionId: string;
  orderId: string;
  orderNumber: string;
  customerEmail: string;
  /** Whole paisa. */
  amount: number;
}

/** What the provider itself says about a payment session. A browser is never asked. */
export interface SessionDetails {
  /** `open`: the customer can still pay. `closed`: nobody can pay here any more. */
  state: 'open' | 'paid' | 'closed';
  /** The payment page, while the session is open. */
  url: string | null;
  transactionId: string | null;
  /** The provider's own reference, needed for refunds. */
  paymentReference: string | null;
  amount: number;
  currency: string;
  /** The money arrived, but the provider advises a manual check before delivery. */
  isHighRisk: boolean;
}

export interface RefundResult {
  reference: string;
  /** False while the bank still works on it. */
  isCompleted: boolean;
}

/** Boundary around the online payment provider. Methods throw when it cannot be reached. */
export interface PaymentGateway {
  /** Smallest and largest order total that can be paid online, in paisa. */
  readonly limits: { min: number; max: number };
  createSession(request: SessionRequest): Promise<{ sessionId: string; url: string }>;
  getSession(sessionId: string): Promise<SessionDetails>;
  /** Makes sure that nobody can pay an open session any more. */
  closeSession(sessionId: string): Promise<void>;
  /** Sends the whole payment back. Safe to repeat: money is never returned twice. */
  refund(paymentReference: string, amount: number): Promise<RefundResult>;
  /**
   * Checks that a notification really comes from the provider. Returns the session that it is
   * about, or null when it is about something else. Throws when the signature is wrong.
   */
  readNotification(body: Buffer, signature: string): string | null;
}
