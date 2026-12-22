import { validateSlots } from './slots';
import type { WeeklySlot } from './slots';

export const CONTRACT_TYPES = ['per_lesson', 'pack', 'monthly'] as const;
export const COLLECTION_MODES = ['platform', 'offline'] as const;
export const CONTRACT_STATUSES = ['active', 'ended', 'canceled'] as const;

export type ContractType = (typeof CONTRACT_TYPES)[number];
export type CollectionMode = (typeof COLLECTION_MODES)[number];
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

export type ContractTerms = {
  type: ContractType;
  lessonsPerPack: number | null;
  slots: WeeklySlot[] | null;
  billingDay: number | null;
  startsOn: string;
  endsOn: string | null;
};

export type TermsProblem = { field: string; message: string };

type Rule = TermsProblem & { isBroken: (terms: ContractTerms) => boolean };

const RULES: Rule[] = [
  {
    field: 'lessonsPerPack',
    message: 'lessonsPerPack is required for a pack contract',
    isBroken: ({ type, lessonsPerPack }) => type === 'pack' && lessonsPerPack === null,
  },
  {
    field: 'lessonsPerPack',
    message: 'lessonsPerPack only applies to a pack contract',
    isBroken: ({ type, lessonsPerPack }) => type !== 'pack' && lessonsPerPack !== null,
  },
  {
    field: 'slots',
    message: 'slots are required for a monthly contract',
    isBroken: ({ type, slots }) => type === 'monthly' && !slots?.length,
  },
  {
    field: 'billingDay',
    message: 'billingDay is required for a monthly contract',
    isBroken: ({ type, billingDay }) => type === 'monthly' && billingDay === null,
  },
  {
    field: 'billingDay',
    message: 'billingDay only applies to a monthly contract',
    isBroken: ({ type, billingDay }) => type !== 'monthly' && billingDay !== null,
  },
  {
    field: 'slots',
    message: 'slots must be valid and must not overlap each other',
    isBroken: ({ slots }) => slots !== null && !validateSlots(slots).ok,
  },
];

const END_BEFORE_START: TermsProblem = {
  field: 'endsOn',
  message: 'endsOn must not be before startsOn',
};

/** What is wrong with the combination of fields, given the contract type. */
export function findTermsProblems(terms: ContractTerms): TermsProblem[] {
  return RULES.filter((rule) => rule.isBroken(terms)).map(({ field, message }) => ({
    field,
    message,
  }));
}

/** Only for an end date the teacher chose: ending a contract before it starts is legitimate. */
export function findEndDateProblems({ startsOn, endsOn }: ContractTerms): TermsProblem[] {
  return endsOn !== null && endsOn < startsOn ? [END_BEFORE_START] : [];
}
