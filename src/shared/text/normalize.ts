/** Makes two spellings of a name comparable: case, spaces and Unicode forms do not matter. */
export function normalizeName(name: string): string {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}
