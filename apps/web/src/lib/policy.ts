import type { components } from '@/lib/api/schema';

export type Policy = components['schemas']['PolicyDto'];
export type PolicyField = keyof Policy;
export type PolicyValue = Policy[PolicyField];

/** A sentence in pieces: fixed words, and the values the teacher can change. */
export type Segment = string | { field: PolicyField; text: string };

export type RuleKey = 'cancellation' | 'allowance' | 'expiry' | 'pack';

export const TEACHER_CANCEL_SENTENCE =
  'Quando o cancelamento é do professor, o aluno sempre ganha uma reposição.';

const days = (count: number) => (count === 1 ? '1 dia' : `${count} dias`);
const makeups = (count: number) => (count === 1 ? '1 reposição' : `${count} reposições`);

function cancellationRule({ cancellationNoticeHours: hours, ...policy }: Policy): Segment[] {
  const when = hours === 0 ? 'depois do início da aula' : `com menos de ${hours}h de antecedência`;
  return [
    'Cancelamentos ',
    { field: 'cancellationNoticeHours', text: when },
    ' ',
    {
      field: 'lateCancelCountsAsGiven',
      text: policy.lateCancelCountsAsGiven ? 'contam' : 'não contam',
    },
    ' como aula dada.',
  ];
}

function allowanceRule({ makeupsPerMonth: count }: Policy): Segment[] {
  const field = 'makeupsPerMonth' as const;
  if (count === 0) {
    return ['Cancelamentos do aluno ', { field, text: 'não geram reposição' }, '.'];
  }
  return [
    'Cancelando no prazo, o aluno ganha ',
    { field, text: `até ${makeups(count)}` },
    ' por mês.',
  ];
}

function packRule({ packCreditExpiryDays: count }: Policy): Segment[] {
  const text = count === null ? 'não expiram' : `expiram em ${days(count)}`;
  return ['Os créditos de pacote ', { field: 'packCreditExpiryDays', text }, '.'];
}

// The same words as the API's explanations; policy.test.ts keeps the two in step.
export function ruleSentences(policy: Policy): Record<RuleKey, Segment[]> {
  return {
    cancellation: cancellationRule(policy),
    allowance: allowanceRule(policy),
    expiry: [
      'Cada reposição vale por ',
      { field: 'makeupExpiryDays', text: days(policy.makeupExpiryDays) },
      '.',
    ],
    pack: packRule(policy),
  };
}

export const sentenceText = (segments: Segment[]) =>
  segments.map((segment) => (typeof segment === 'string' ? segment : segment.text)).join('');

type FieldSpec = {
  label: string;
  choices: PolicyValue[];
  describe: (value: PolicyValue) => string;
};

export const POLICY_FIELDS: Record<PolicyField, FieldSpec> = {
  cancellationNoticeHours: {
    label: 'Antecedência para cancelar',
    choices: [0, 2, 6, 12, 24, 48, 72],
    describe: (value) => (value === 0 ? 'Até o início da aula' : `${value}h antes`),
  },
  lateCancelCountsAsGiven: {
    label: 'Cancelamento em cima da hora',
    choices: [true, false],
    describe: (value) => (value ? 'Conta como aula dada' : 'Não conta como aula dada'),
  },
  makeupsPerMonth: {
    label: 'Reposições por mês',
    choices: [0, 1, 2, 3, 4, 8],
    describe: (value) => (value === 0 ? 'Nenhuma' : makeups(value as number)),
  },
  makeupExpiryDays: {
    label: 'Validade da reposição',
    choices: [7, 15, 30, 60, 90, 180, 365],
    describe: (value) => days(value as number),
  },
  packCreditExpiryDays: {
    label: 'Validade dos créditos de pacote',
    choices: [30, 60, 90, 180, 365, null],
    describe: (value) => (value === null ? 'Não expiram' : days(value as number)),
  },
};

export const POLICY_FIELD_NAMES = Object.keys(POLICY_FIELDS) as PolicyField[];

// A value saved by another client may not be among the choices; it is still offered.
export function choicesFor(field: PolicyField, current: PolicyValue): PolicyValue[] {
  const { choices } = POLICY_FIELDS[field];
  if (choices.includes(current)) return choices;
  return [...choices, current].sort((a, b) => Number(a) - Number(b));
}

export type Preset = { name: string; summary: string; policy: Policy };

export const PRESETS: Preset[] = [
  {
    name: 'Mensal, 2 aulas por semana',
    summary: '24h de aviso e 1 reposição por mês.',
    policy: {
      cancellationNoticeHours: 24,
      lateCancelCountsAsGiven: true,
      makeupsPerMonth: 1,
      makeupExpiryDays: 30,
      packCreditExpiryDays: 90,
    },
  },
  {
    name: 'Flexível',
    summary: '12h de aviso e até 2 reposições por mês.',
    policy: {
      cancellationNoticeHours: 12,
      lateCancelCountsAsGiven: true,
      makeupsPerMonth: 2,
      makeupExpiryDays: 60,
      packCreditExpiryDays: 180,
    },
  },
  {
    name: 'Sem reposição',
    summary: '24h de aviso; cancelamento do aluno não gera reposição.',
    policy: {
      cancellationNoticeHours: 24,
      lateCancelCountsAsGiven: true,
      makeupsPerMonth: 0,
      makeupExpiryDays: 30,
      packCreditExpiryDays: 90,
    },
  },
];

export function samePolicy(a: Policy, b: Policy): boolean {
  return POLICY_FIELD_NAMES.every((field) => a[field] === b[field]);
}
