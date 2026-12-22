import { describe, expect, test } from 'vitest';
import {
  contractChanges,
  contractDraftOf,
  newContractDraft,
  stepErrors,
  toContractBody,
  type Contract,
  type ContractDraft,
} from './contracts';

const draft = (changes: Partial<ContractDraft> = {}): ContractDraft => ({
  ...newContractDraft('2027-02-01'),
  price: '1.250,00',
  slots: [{ weekday: 2, start: '18:00', durationMin: '60' }],
  ...changes,
});

describe('Contratos', () => {
  test('Deve montar um contrato mensal em centavos, com vencimento e horários', () => {
    expect(toContractBody(draft())).toEqual({
      type: 'monthly',
      priceCents: 125000,
      lessonsPerPack: null,
      slots: [{ weekday: 2, start: '18:00', durationMin: 60 }],
      billingDay: 5,
      collectionMode: 'offline',
      startsOn: '2027-02-01',
      endsOn: null,
      defaultMeetingUrl: null,
    });
  });

  test.each([
    ['pack' as const, 8, null],
    ['per_lesson' as const, null, null],
  ])('Deve enviar só os campos do tipo %s', (type, lessonsPerPack, billingDay) => {
    const body = toContractBody(draft({ type, lessonsPerPack: '8', slots: [] }));

    expect(body).toMatchObject({ lessonsPerPack, billingDay, slots: null });
  });

  test.each<[string, 'price' | 'slots' | 'billing' | 'period', Partial<ContractDraft>, string]>([
    ['preço vazio', 'price', { price: '' }, 'price'],
    ['pacote sem quantidade', 'price', { type: 'pack' }, 'lessonsPerPack'],
    ['mensal sem horário', 'slots', { slots: [] }, 'slots'],
    [
      'horário sem início',
      'slots',
      { slots: [{ weekday: 1, start: '', durationMin: '60' }] },
      'slots',
    ],
    [
      'horários sobrepostos',
      'slots',
      {
        slots: [
          { weekday: 1, start: '10:00', durationMin: '60' },
          { weekday: 1, start: '10:30', durationMin: '60' },
        ],
      },
      'slots',
    ],
    [
      'domingo que invade a segunda',
      'slots',
      {
        slots: [
          { weekday: 7, start: '23:30', durationMin: '60' },
          { weekday: 1, start: '00:00', durationMin: '60' },
        ],
      },
      'slots',
    ],
    ['vencimento depois do dia 28', 'billing', { billingDay: '31' }, 'billingDay'],
    ['fim antes do início', 'period', { endsOn: '2027-01-01' }, 'endsOn'],
    ['link incompleto', 'period', { meetingUrl: 'meet' }, 'meetingUrl'],
  ])('Não deve aceitar %s', (_case, step, changes, field) => {
    expect(Object.keys(stepErrors(step, draft(changes)))).toEqual([field]);
  });

  test.each<[string, Partial<ContractDraft>]>([
    ['avulso sem horários', { type: 'per_lesson', slots: [] }],
    ['pacote sem horários', { type: 'pack', lessonsPerPack: '8', slots: [] }],
    ['mensal completo', {}],
  ])('Deve aceitar %s em todos os passos', (_case, changes) => {
    for (const step of ['price', 'slots', 'billing', 'period'] as const) {
      expect(stepErrors(step, draft(changes))).toEqual({});
    }
  });
});

describe('Edição de contrato', () => {
  const monthly = {
    type: 'monthly',
    priceCents: 40000,
    lessonsPerPack: null,
    slots: [{ weekday: 2, start: '18:00', durationMin: 60 }],
    billingDay: 5,
    collectionMode: 'offline',
    startsOn: '2027-01-01',
    endsOn: null,
    defaultMeetingUrl: null,
  } as unknown as Contract;

  test('Não deve reenviar o que não mudou', () => {
    expect(contractChanges(monthly, contractDraftOf(monthly))).toEqual({});
  });

  test('Deve enviar preço, horário, vencimento e fim alterados', () => {
    const changed = {
      ...contractDraftOf(monthly),
      ...{ price: '450,00', billingDay: '10', endsOn: '2027-06-30' },
      slots: [{ weekday: 3, start: '19:00', durationMin: '60' }],
    };

    expect(contractChanges(monthly, changed)).toEqual({
      priceCents: 45000,
      billingDay: 10,
      endsOn: '2027-06-30',
      slots: [{ weekday: 3, start: '19:00', durationMin: 60 }],
    });
  });
});
