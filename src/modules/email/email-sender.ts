export interface Email {
  /** Name of the store, shown as the sender. */
  fromName: string;
  to: string;
  subject: string;
  text: string;
}

/** Boundary around the email service. */
export interface EmailSender {
  /** True when emails only appear in the log of a developer. */
  readonly isSimulated?: boolean;
  send(email: Email): Promise<void>;
}
