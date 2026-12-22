// Mirrors of the API's rules, so a mistake is shown before the request. The API still decides;
// validation.test.ts compares these with the API's own functions.
import { z } from 'zod';

export const PASSWORD_MIN_LENGTH = 8;
export const NAME_MAX_LENGTH = 120;
export const GOALS_MAX_LENGTH = 2000;
export const NOTE_MAX_LENGTH = 1000;

const PHONE_SEPARATORS = /[\s().-]/g;
const PHONE_DIGITS = /^\+?\d+$/;
const BRAZIL_CODE = '55';
const BRAZILIAN_NUMBER = /^[1-9]{2}(9\d{8}|[2-5]\d{7})$/;
const FOREIGN_NUMBER = /^[1-9]\d{7,14}$/;
const NATIONAL_MAX_LENGTH = 11;

export function isPhone(value: string): boolean {
  const compact = value.replace(PHONE_SEPARATORS, '');
  if (!PHONE_DIGITS.test(compact)) return false;
  const international = compact.startsWith('+');
  const digits = international ? compact.slice(1) : compact.replace(/^0/, '');
  const hasCountryCode =
    digits.startsWith(BRAZIL_CODE) && (international || digits.length > NATIONAL_MAX_LENGTH);
  if (hasCountryCode) return BRAZILIAN_NUMBER.test(digits.slice(BRAZIL_CODE.length));
  return international ? FOREIGN_NUMBER.test(digits) : BRAZILIAN_NUMBER.test(digits);
}

const CPF_PUNCTUATION = /[\s.-]/g;
const ELEVEN_DIGITS = /^\d{11}$/;
const REPEATED_DIGIT = /^(\d)\1+$/;
const CPF_BASE_LENGTH = 9;

function checkDigit(digits: string): number {
  const weighted = [...digits].reduce(
    (sum, digit, index) => sum + Number(digit) * (digits.length + 1 - index),
    0,
  );
  return ((weighted * 10) % 11) % 10;
}

export function isCpf(value: string): boolean {
  const digits = value.replace(CPF_PUNCTUATION, '');
  if (!ELEVEN_DIGITS.test(digits) || REPEATED_DIGIT.test(digits)) return false;
  return [CPF_BASE_LENGTH, CPF_BASE_LENGTH + 1].every(
    (length) => checkDigit(digits.slice(0, length)) === Number(digits[length]),
  );
}

export const emailSchema = z.string().trim().pipe(z.email('Digite um e-mail válido.'));

export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`);

export const nameSchema = z
  .string()
  .trim()
  .min(1, 'Digite o nome.')
  .max(NAME_MAX_LENGTH, `Use até ${NAME_MAX_LENGTH} caracteres.`);

const emptyOr = (isValid: (value: string) => boolean, message: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === '' || isValid(value), message);

export const optionalEmailSchema = emptyOr(
  (value) => z.email().safeParse(value).success,
  'Digite um e-mail válido.',
);
export const optionalPhoneSchema = emptyOr(isPhone, 'Digite o telefone com DDD.');
export const optionalCpfSchema = emptyOr(isCpf, 'Confira o CPF.');
