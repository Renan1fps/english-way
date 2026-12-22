// Contracts as the teacher reads and writes them. The rules mirror the API's, so a mistake is
// shown at the step that made it; the API still decides.
import type { components } from '@/lib/api/schema';
import { formatBRL } from '@/lib/format';
import { maskBRL, parseBRL } from '@/lib/money';
import { minutesOf, weekday } from '@/lib/weekdays';

export type Contract = components['schemas']['ContractDto'];
export type ContractType = Contract['type'];
export type CollectionMode = Contract['collectionMode'];
type CreateContract = components['schemas']['CreateContractDto'];
type Slot = components['schemas']['SlotDto'];

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  per_lesson: 'Aula avulsa',
  pack: 'Pacote de aulas',
  monthly: 'Mensalidade',
};

export const CONTRACT_STATUS_LABELS: Record<Contract['status'], string> = {
  active: 'Ativo',
  ended: 'Encerrado',
  canceled: 'Cancelado',
};

export const MAX_BILLING_DAY = 28;
const MAX_LESSONS_PER_PACK = 500;
const MAX_DURATION_MIN = 1440;
const MINUTES_PER_WEEK = 7 * MAX_DURATION_MIN;

export type SlotDraft = { weekday: number; start: string; durationMin: string };

export type ContractDraft = {
  type: ContractType;
  price: string;
  lessonsPerPack: string;
  slots: SlotDraft[];
  billingDay: string;
  collectionMode: CollectionMode;
  startsOn: string;
  endsOn: string;
  meetingUrl: string;
};

export const newSlot = (): SlotDraft => ({ weekday: 1, start: '', durationMin: '60' });

export const newContractDraft = (startsOn: string): ContractDraft => ({
  ...{ type: 'monthly', price: '', lessonsPerPack: '', slots: [newSlot()] },
  ...{ billingDay: '5', collectionMode: 'offline', startsOn, endsOn: '', meetingUrl: '' },
});

export const WIZARD_STEPS = ['type', 'price', 'slots', 'billing', 'period', 'review'] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number];
export type DraftErrors = Partial<Record<string, string>>;

/** Only a monthly contract has something to say about billing: its due day. */
export const stepsFor = (type: ContractType): readonly WizardStep[] =>
  WIZARD_STEPS.filter((step) => step !== 'billing' || type === 'monthly');

const isWholeBetween = (text: string, min: number, max: number) =>
  /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max;

function priceErrors({ type, price, lessonsPerPack }: ContractDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (parseBRL(price) === null) errors.price = 'Digite o valor, como 250 ou 1.250,00.';
  if (type === 'pack' && !isWholeBetween(lessonsPerPack, 1, MAX_LESSONS_PER_PACK)) {
    errors.lessonsPerPack = `Informe de 1 a ${MAX_LESSONS_PER_PACK} aulas.`;
  }
  return errors;
}

// Minutes from Monday 00:00. A slot late on Sunday runs into Monday.
function overlaps(first: SlotDraft, second: SlotDraft): boolean {
  const startOf = (slot: SlotDraft) =>
    (slot.weekday - 1) * MAX_DURATION_MIN + minutesOf(slot.start);
  const gap = (from: SlotDraft, to: SlotDraft) =>
    (startOf(to) - startOf(from) + MINUTES_PER_WEEK) % MINUTES_PER_WEEK;
  return (
    gap(first, second) < Number(first.durationMin) ||
    gap(second, first) < Number(second.durationMin)
  );
}

function slotsErrors({ type, slots }: ContractDraft): DraftErrors {
  if (slots.length === 0) {
    return type === 'monthly' ? { slots: 'A mensalidade precisa de um horário fixo.' } : {};
  }
  const isFilled = slots.every(
    (slot) => slot.start && isWholeBetween(slot.durationMin, 1, MAX_DURATION_MIN),
  );
  if (!isFilled) return { slots: 'Preencha o horário e a duração de cada linha.' };
  const clash = slots.some((slot, index) =>
    slots.slice(index + 1).some((other) => overlaps(slot, other)),
  );
  return clash ? { slots: 'Há horários fixos que se sobrepõem.' } : {};
}

function billingErrors({ type, billingDay }: ContractDraft): DraftErrors {
  if (type !== 'monthly' || isWholeBetween(billingDay, 1, MAX_BILLING_DAY)) return {};
  return { billingDay: `Escolha um dia de 1 a ${MAX_BILLING_DAY}.` };
}

const isWebUrl = (value: string) => /^https?:\/\/\S+\.\S+/.test(value);

function periodErrors({ startsOn, endsOn, meetingUrl }: ContractDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!startsOn) errors.startsOn = 'Informe o início.';
  if (endsOn && endsOn < startsOn) errors.endsOn = 'O fim não pode ser antes do início.';
  if (meetingUrl.trim() && !isWebUrl(meetingUrl.trim())) {
    errors.meetingUrl = 'Cole o link completo, começando com https://.';
  }
  return errors;
}

const STEP_RULES: Record<WizardStep, (draft: ContractDraft) => DraftErrors> = {
  type: () => ({}),
  price: priceErrors,
  slots: slotsErrors,
  billing: billingErrors,
  period: periodErrors,
  review: () => ({}),
};

export const stepErrors = (step: WizardStep, draft: ContractDraft) => STEP_RULES[step](draft);

const toSlot = ({ weekday: day, start, durationMin }: SlotDraft) =>
  // The generated type of `weekday` is wrong: the API documents no type for it.
  ({ weekday: day, start, durationMin: Number(durationMin) }) as unknown as Slot;

export function toContractBody(draft: ContractDraft): CreateContract {
  const { type, price, lessonsPerPack, slots, billingDay, collectionMode } = draft;
  return {
    type,
    priceCents: parseBRL(price)!,
    lessonsPerPack: type === 'pack' ? Number(lessonsPerPack) : null,
    slots: slots.length ? slots.map(toSlot) : null,
    billingDay: type === 'monthly' ? Number(billingDay) : null,
    collectionMode,
    startsOn: draft.startsOn,
    endsOn: draft.endsOn || null,
    defaultMeetingUrl: draft.meetingUrl.trim() || null,
  };
}

export function priceLabel(type: ContractType, cents: number, lessonsPerPack: number | null) {
  const price = formatBRL(cents);
  if (type === 'monthly') return `${price} por mês`;
  if (type === 'pack') return `${price} por pacote de ${lessonsPerPack} aulas`;
  return `${price} por aula`;
}

export function slotLabel(slot: { weekday: unknown; start: string; durationMin: number | string }) {
  return `${weekday(Number(slot.weekday)).short} ${slot.start} (${slot.durationMin} min)`;
}

export type ContractChanges = components['schemas']['UpdateContractDto'];

const EDITABLE = [
  'priceCents',
  'slots',
  'billingDay',
  'collectionMode',
  'endsOn',
  'defaultMeetingUrl',
] as const;

/** The contract as its form shows it. */
export function contractDraftOf(contract: Contract): ContractDraft {
  return {
    type: contract.type,
    price: maskBRL(String(contract.priceCents)),
    lessonsPerPack: String(contract.lessonsPerPack ?? ''),
    slots: (contract.slots ?? []).map(({ weekday: day, start, durationMin }) => ({
      weekday: Number(day),
      start,
      durationMin: String(durationMin),
    })),
    billingDay: String(contract.billingDay ?? ''),
    collectionMode: contract.collectionMode,
    startsOn: contract.startsOn,
    endsOn: contract.endsOn ?? '',
    meetingUrl: contract.defaultMeetingUrl ?? '',
  };
}

/** Only what was changed: sending a field again would redo what the API does when it changes. */
export function contractChanges(contract: Contract, draft: ContractDraft): ContractChanges {
  const before = toContractBody(contractDraftOf(contract));
  const after = toContractBody(draft);
  const changed = EDITABLE.filter(
    (field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]),
  );
  return Object.fromEntries(changed.map((field) => [field, after[field]])) as ContractChanges;
}
