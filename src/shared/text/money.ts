const takaFormat = new Intl.NumberFormat('en-BD', { maximumFractionDigits: 2 });

/** Whole paisa as readable text, for example ৳1,250. */
export function formatTaka(paisa: number): string {
  return `৳${takaFormat.format(paisa / 100)}`;
}
