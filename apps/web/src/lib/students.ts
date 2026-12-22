import type { components } from '@/lib/api/schema';

export type Student = components['schemas']['StudentDto'];
export type StudentStatus = Student['status'];
export type CefrLevel = NonNullable<Student['cefrLevel']>;

export const CEFR_LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const STATUS_LABELS: Record<StudentStatus, string> = {
  active: 'Ativo',
  paused: 'Pausado',
  archived: 'Arquivado',
};

const BRAZILIAN_E164 = /^\+55(\d{2})(\d{4,5})(\d{4})$/;
const NON_DIGITS = /\D/g;

export function formatPhone(phone: string): string {
  return phone.replace(BRAZILIAN_E164, '($1) $2-$3');
}

export function whatsappHref(phone: string): string {
  return `https://wa.me/${phone.replace(NON_DIGITS, '')}`;
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const last = words.length > 1 ? words[words.length - 1]![0] : '';
  return `${words[0]?.[0] ?? ''}${last}`.toUpperCase();
}
