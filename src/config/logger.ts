import { pino, type DestinationStream, type Logger } from 'pino';

export type { Logger };

/** Writes to the standard output unless a test passes its own destination. */
export function createLogger(level: string, destination?: DestinationStream): Logger {
  const options = { level, redact: { paths: ['*.password'], censor: '[redacted]' } };
  return destination ? pino(options, destination) : pino(options);
}
