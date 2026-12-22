const CENTS_PER_REAL = 100;
// "1250", "1250,5" and "1.250,00", with or without "R$".
const AMOUNT = /^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/;

/** The cents of an amount typed in Brazilian notation, or null when it is not one. */
export function parseBRL(text: string): number | null {
  const amount = text.replace(/R\$|\s/g, '');
  if (!AMOUNT.test(amount)) return null;
  return Math.round(Number(amount.replaceAll('.', '').replace(',', '.')) * CENTS_PER_REAL);
}
