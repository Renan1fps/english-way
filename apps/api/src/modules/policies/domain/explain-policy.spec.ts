import { explainPolicy } from './explain-policy';
import { defaultPolicy } from './makeup';
import type { PolicyOverride } from './policy';

describe('explainPolicy', () => {
  test('Deve explicar a política padrão em frases simples', () => {
    expect(explainPolicy(defaultPolicy())).toEqual([
      'Cancelamentos com menos de 24h de antecedência contam como aula dada.',
      'Cancelando no prazo, o aluno ganha até 1 reposição por mês.',
      'Quando o cancelamento é do professor, o aluno sempre ganha uma reposição.',
      'Cada reposição vale por 30 dias.',
      'Os créditos de pacote expiram em 90 dias.',
    ]);
  });

  test.each<[PolicyOverride, string]>([
    [
      { lateCancelCountsAsGiven: false },
      'Cancelamentos com menos de 24h de antecedência não contam como aula dada.',
    ],
    [
      { cancellationNoticeHours: 0 },
      'Cancelamentos depois do início da aula contam como aula dada.',
    ],
    [{ makeupsPerMonth: 0 }, 'Cancelamentos do aluno não geram reposição.'],
    [{ makeupsPerMonth: 3 }, 'Cancelando no prazo, o aluno ganha até 3 reposições por mês.'],
    [{ makeupExpiryDays: 1 }, 'Cada reposição vale por 1 dia.'],
    [{ packCreditExpiryDays: null }, 'Os créditos de pacote não expiram.'],
    [{ packCreditExpiryDays: 1 }, 'Os créditos de pacote expiram em 1 dia.'],
  ])('Deve explicar %j', (change, sentence) => {
    expect(explainPolicy({ ...defaultPolicy(), ...change })).toContain(sentence);
  });
});
