import type { IntegrationConfig, IntegrationName } from '../../config/integration-schemas.js';

/**
 * Asks a service whether it accepts the keys. Returns null when everything is fine, or a sentence
 * for the administrator. Throws when the service cannot be reached.
 */
export type IntegrationChecks = {
  [Name in IntegrationName]: (config: IntegrationConfig<Name>) => Promise<string | null>;
};
