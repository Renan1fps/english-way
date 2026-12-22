import { isEmail } from 'class-validator';
import { normalizePhone } from '../../../common/phone';
import { CEFR_LEVELS } from './cefr';
import type { CefrLevel } from './cefr';
import { normalizeCpf } from './cpf';
import { GOALS_MAX_LENGTH, NAME_MAX_LENGTH } from './student-limits';

const HEADER_ALIASES = {
  name: ['nome', 'name'],
  email: ['email', 'e-mail'],
  phone: ['telefone', 'celular', 'whatsapp', 'phone'],
  cefrLevel: ['nivel', 'level'],
  goals: ['objetivos', 'goals'],
  taxId: ['cpf', 'tax_id'],
} as const;

const ACCENTS = /\p{Diacritic}/gu;

type Field = keyof typeof HEADER_ALIASES;

export type ImportedStudent = {
  name: string;
  email: string | null;
  phone: string | null;
  cefrLevel: CefrLevel | null;
  goals: string | null;
  taxId: string | null;
};

export type CsvRowResult = { ok: true; student: ImportedStudent } | { ok: false; errors: string[] };

type Parsed<T> = { value: T | null; error?: string };

function normalizeHeader(header: string): string {
  return header.normalize('NFD').replace(ACCENTS, '').trim().toLowerCase();
}

function fieldOf(header: string): Field | undefined {
  const normalized = normalizeHeader(header);
  const fields = Object.keys(HEADER_ALIASES) as Field[];
  return fields.find((field) => (HEADER_ALIASES[field] as readonly string[]).includes(normalized));
}

export function hasNameColumn(headers: string[]): boolean {
  return headers.some((header) => fieldOf(header) === 'name');
}

/** The first filled cell of each known column, so that "telefone" and "celular" can coexist. */
function readFields(headers: string[], cells: string[]): Partial<Record<Field, string>> {
  const values: Partial<Record<Field, string>> = {};
  headers.forEach((header, index) => {
    const field = fieldOf(header);
    const cell = cells[index]?.trim();
    if (field && cell) values[field] ??= cell;
  });
  return values;
}

function parseName(value?: string): Parsed<string> {
  if (!value) return { value: null, error: 'Nome é obrigatório' };
  if (value.length <= NAME_MAX_LENGTH) return { value };
  return { value: null, error: `Nome deve ter até ${NAME_MAX_LENGTH} caracteres` };
}

function parseGoals(value?: string): Parsed<string> {
  if (!value || value.length <= GOALS_MAX_LENGTH) return { value: value ?? null };
  return { value: null, error: `Objetivos devem ter até ${GOALS_MAX_LENGTH} caracteres` };
}

/** An empty cell is fine; a filled one that the normalizer refuses is not. */
function parseOptional<T>(
  value: string | undefined,
  normalize: (value: string) => T | null,
  error: string,
): Parsed<T> {
  if (!value) return { value: null };
  const normalized = normalize(value);
  return normalized === null ? { value: null, error } : { value: normalized };
}

const toEmail = (value: string) => (isEmail(value) ? value : null);
const toLevel = (value: string) =>
  CEFR_LEVELS.find((level) => level === value.toUpperCase()) ?? null;

function parseFields(values: Partial<Record<Field, string>>) {
  return {
    name: parseName(values.name),
    email: parseOptional(values.email, toEmail, 'E-mail inválido'),
    phone: parseOptional(values.phone, normalizePhone, 'Telefone inválido'),
    cefrLevel: parseOptional(values.cefrLevel, toLevel, 'Nível deve ser A1, A2, B1, B2, C1 ou C2'),
    goals: parseGoals(values.goals),
    taxId: parseOptional(values.taxId, normalizeCpf, 'CPF inválido'),
  };
}

export function mapCsvRow(headers: string[], cells: string[]): CsvRowResult {
  const parsed = parseFields(readFields(headers, cells));
  const errors = Object.values(parsed).flatMap(({ error }) => (error ? [error] : []));
  if (errors.length > 0) return { ok: false, errors };
  const entries = Object.entries(parsed).map(([field, { value }]) => [field, value]);
  return { ok: true, student: Object.fromEntries(entries) as ImportedStudent };
}
