/** Removes contact details that a customer typed by accident. The model never needs them. */
export function redactPersonalData(text: string): string {
  return text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email]')
    .replace(/\+?[\p{Nd}](?:[\s-]?[\p{Nd}]){7,}/gu, '[number]');
}
