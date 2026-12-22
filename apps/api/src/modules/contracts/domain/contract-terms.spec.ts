import { findEndDateProblems, findTermsProblems } from './contract-terms';
import type { ContractTerms } from './contract-terms';

const slots: ContractTerms['slots'] = [{ weekday: 1, start: '10:00', durationMin: 60 }];
const base: ContractTerms = {
  type: 'per_lesson',
  lessonsPerPack: null,
  slots: null,
  billingDay: null,
  startsOn: '2027-01-01',
  endsOn: null,
};
const fieldsOf = (terms: Partial<ContractTerms>) =>
  findTermsProblems({ ...base, ...terms }).map((problem) => problem.field);

describe('findTermsProblems', () => {
  test.each<[string, Partial<ContractTerms>]>([
    ['avulso sem horários', {}],
    ['avulso com horários', { slots }],
    ['pacote', { type: 'pack', lessonsPerPack: 8 }],
    ['mensal', { type: 'monthly', slots, billingDay: 5 }],
  ])('Deve aceitar contrato %s', (_case, terms) => {
    expect(fieldsOf(terms)).toEqual([]);
  });

  test.each<[string, Partial<ContractTerms>, string[]]>([
    ['pacote sem quantidade', { type: 'pack' }, ['lessonsPerPack']],
    ['avulso com quantidade', { lessonsPerPack: 8 }, ['lessonsPerPack']],
    ['mensal sem nada', { type: 'monthly' }, ['slots', 'billingDay']],
    ['mensal com lista vazia', { type: 'monthly', slots: [], billingDay: 5 }, ['slots']],
    ['avulso com dia de cobrança', { billingDay: 5 }, ['billingDay']],
    ['horários sobrepostos', { slots: [...slots!, ...slots!] }, ['slots']],
  ])('Não deve aceitar %s', (_case, terms, fields) => {
    expect(fieldsOf(terms)).toEqual(fields);
  });
});

describe('findEndDateProblems', () => {
  test.each([null, '2027-01-01', '2027-02-01'])('Deve aceitar término em %s', (endsOn) => {
    expect(findEndDateProblems({ ...base, endsOn })).toEqual([]);
  });

  test('Não deve aceitar término antes do início', () => {
    expect(findEndDateProblems({ ...base, endsOn: '2026-12-31' })).toEqual([
      expect.objectContaining({ field: 'endsOn' }),
    ]);
  });
});
