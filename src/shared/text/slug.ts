/** Creates a URL name and keeps letters of every script: "মিনিকেট চাল 5 kg" → "মিনিকেট-চাল-5-kg". */
export function createSlug(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}
