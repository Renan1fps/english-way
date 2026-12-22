const CENTS_PER_REAL = 100;
// "1250", "1250,5" and "1.250,00", with or without "R$".
const MAX_MASK_DIGITS = 11;
const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 });
const AMOUNT = /^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/;

/** The cents of an amount typed in Brazilian notation, or null when it is not one. */
export function parseBRL(text: string): number | null {
  const amount = text.replace(/R\$|\s/g, '');
  if (!AMOUNT.test(amount)) return null;
  return Math.round(Number(amount.replaceAll('.', '').replace(',', '.')) * CENTS_PER_REAL);
}

/** What an amount field shows while it is typed: the digits fill it from the cents up. */
export function maskBRL(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, MAX_MASK_DIGITS);
  return digits ? decimal.format(Number(digits) / CENTS_PER_REAL) : '';
}
