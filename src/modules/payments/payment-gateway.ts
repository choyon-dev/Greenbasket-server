export interface PaymentSessionRequest {
  transactionId: string;
  /** Whole paisa. */
  amount: number;
  orderNumber: string;
  itemCount: number;
  customer: { name: string; email: string; phone: string; address: string; city: string };
}

/** A payment that the provider itself confirmed, never one that a browser reported. */
export interface VerifiedPayment {
  transactionId: string;
  /** The provider's own reference, needed for refunds. */
  providerReference: string;
  amount: number;
  currency: string;
  /** The money arrived, but the provider advises a manual check before delivery. */
  isHighRisk: boolean;
}

/** Boundary around the online payment provider. Every method throws when it cannot be reached. */
export interface PaymentGateway {
  /** Returns the address of the hosted payment page. */
  createSession(request: PaymentSessionRequest): Promise<string>;
  /** Looks up a payment by the ID that a notification contained. Null when it is not valid. */
  verify(validationId: string): Promise<VerifiedPayment | null>;
  /** Looks up a payment by our own ID. Null when nobody has paid. */
  findByTransactionId(transactionId: string): Promise<VerifiedPayment | null>;
}
