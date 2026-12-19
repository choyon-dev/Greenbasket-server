/** Makes spreadsheet programs read the file as UTF-8, which Bangla names need. */
const BYTE_ORDER_MARK = '\uFEFF';

/** Spreadsheet programs run text that starts with one of these as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;

function toCell(value: string | number): string {
  if (typeof value === 'number') return String(value);
  const text = FORMULA_START.test(value) ? `'${value}` : value;
  return `"${text.replaceAll('"', '""')}"`;
}

export function createCsv(titles: string[], rows: (string | number)[][]): string {
  return BYTE_ORDER_MARK + [titles, ...rows].map((row) => row.map(toCell).join(',')).join('\r\n');
}
