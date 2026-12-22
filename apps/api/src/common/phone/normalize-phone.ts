const SEPARATORS = /[\s().-]/g;
const DIGITS_WITH_OPTIONAL_PLUS = /^\+?\d+$/;
const BRAZIL_CODE = '55';
/** Area code (two digits from 1 to 9) and then a mobile (9 + 8 digits) or a landline number. */
const BRAZILIAN_NUMBER = /^[1-9]{2}(9\d{8}|[2-5]\d{7})$/;
/** E.164 allows at most 15 digits, country code included. */
const FOREIGN_NUMBER = /^[1-9]\d{7,14}$/;
const NATIONAL_MAX_LENGTH = 11;

function toBrazilian(national: string): string | null {
  return BRAZILIAN_NUMBER.test(national) ? `+${BRAZIL_CODE}${national}` : null;
}

function fromInternational(digits: string): string | null {
  if (digits.startsWith(BRAZIL_CODE)) return toBrazilian(digits.slice(BRAZIL_CODE.length));
  return FOREIGN_NUMBER.test(digits) ? `+${digits}` : null;
}

/**
 * The number in E.164, which wa.me links need, or null when it is not one. Without a leading `+`
 * it is read as Brazilian, with or without the trunk `0` or the country code.
 */
export function normalizePhone(value: string): string | null {
  const compact = value.replace(SEPARATORS, '');
  if (!DIGITS_WITH_OPTIONAL_PLUS.test(compact)) return null;
  if (compact.startsWith('+')) return fromInternational(compact.slice(1));
  const digits = compact.replace(/^0/, '');
  const hasCountryCode = digits.length > NATIONAL_MAX_LENGTH && digits.startsWith(BRAZIL_CODE);
  return toBrazilian(hasCountryCode ? digits.slice(BRAZIL_CODE.length) : digits);
}
