const PUNCTUATION = /[\s.-]/g;
const ELEVEN_DIGITS = /^\d{11}$/;
const REPEATED_DIGIT = /^(\d)\1+$/;
const BASE_LENGTH = 9;
const VISIBLE_DIGITS = 2;

/** The check digit that follows `digits`, by the modulo 11 rule. */
function checkDigit(digits: string): number {
  const weighted = [...digits].reduce(
    (sum, digit, index) => sum + Number(digit) * (digits.length + 1 - index),
    0,
  );
  return ((weighted * 10) % 11) % 10;
}

function hasValidCheckDigits(digits: string): boolean {
  return [BASE_LENGTH, BASE_LENGTH + 1].every(
    (length) => checkDigit(digits.slice(0, length)) === Number(digits[length]),
  );
}

/** The eleven digits of a valid CPF, with or without punctuation, or null. */
export function normalizeCpf(value: string): string | null {
  const digits = value.replace(PUNCTUATION, '');
  if (!ELEVEN_DIGITS.test(digits) || REPEATED_DIGIT.test(digits)) return null;
  return hasValidCheckDigits(digits) ? digits : null;
}

/** Shows only the last two digits. */
export function maskCpf(digits: string): string {
  return `***.***.***-${digits.slice(-VISIBLE_DIGITS)}`;
}
