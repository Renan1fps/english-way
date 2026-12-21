import {
  draftMonthlyCharge,
  draftPackCharge,
  draftPerLessonCharge,
  isOverdue,
  periodsDue,
  type MonthlyContract,
} from './charge-calculator';

function monthly(input: Partial<MonthlyContract> = {}): MonthlyContract {
  return {
    id: 'monthly-1',
    priceCents: 40_000,
    billingDay: 10,
    startsOn: '2027-01-01',
    endsOn: null,
    studentName: 'Ana Souza',
    ...input,
  };
}

const perLesson = { id: 'per-lesson-1', priceCents: 8_000, studentName: 'Ana Souza' };
const lesson = (id: string, localDate: string) => ({ id, localDate });

describe('mensalidade', () => {
  test('Deve cobrar o mês inteiro com vencimento no dia de cobrança', () => {
    expect(draftMonthlyCharge(monthly(), '2027-02', [])).toEqual({
      contractId: 'monthly-1',
      periodStart: '2027-02-01',
      periodEnd: '2027-02-28',
      dueOn: '2027-02-10',
      amountCents: 40_000,
      description: 'Mensalidade fevereiro/2027 — Ana Souza',
    });
  });

  test('Deve vencer no dia 28 de fevereiro', () => {
    const draft = draftMonthlyCharge(monthly({ billingDay: 28 }), '2027-02', []);
    expect(draft).toMatchObject({ periodEnd: '2027-02-28', dueOn: '2027-02-28' });
  });

  test('Deve incluir o dia 29 em um fevereiro bissexto', () => {
    const draft = draftMonthlyCharge(monthly(), '2028-02', []);
    expect(draft).toMatchObject({ periodStart: '2028-02-01', periodEnd: '2028-02-29' });
  });

  test('Deve começar o período na data de início e vencer nela após o dia de cobrança', () => {
    const contract = monthly({ startsOn: '2027-02-15' });
    expect(draftMonthlyCharge(contract, '2027-02', [])).toMatchObject({
      periodStart: '2027-02-15',
      dueOn: '2027-02-15',
      amountCents: 40_000,
    });
    expect(draftMonthlyCharge(contract, '2027-03', [])).toMatchObject({
      periodStart: '2027-03-01',
      dueOn: '2027-03-10',
    });
  });

  test('Deve vencer no dia de cobrança quando o contrato começa antes dele', () => {
    const draft = draftMonthlyCharge(monthly({ startsOn: '2027-02-05' }), '2027-02', []);
    expect(draft).toMatchObject({ periodStart: '2027-02-05', dueOn: '2027-02-10' });
  });

  test('Deve cobrar o valor cheio quando o contrato termina no meio do período', () => {
    const draft = draftMonthlyCharge(monthly({ endsOn: '2027-02-05' }), '2027-02', []);
    expect(draft).toMatchObject({
      periodEnd: '2027-02-05',
      dueOn: '2027-02-10',
      amountCents: 40_000,
    });
  });

  test.each([
    ['antes do início', { startsOn: '2027-03-01' }],
    ['depois do fim', { endsOn: '2027-01-31' }],
    ['de um contrato encerrado antes de começar', { startsOn: '2027-02-10', endsOn: '2027-02-09' }],
  ])('Não deve cobrar um mês %s', (_case, dates) => {
    expect(draftMonthlyCharge(monthly(dates), '2027-02', [])).toBeNull();
  });

  test.each([
    ['cobre o mês inteiro', [{ from: '2027-02-01', until: '2027-02-28' }]],
    ['ultrapassa o mês', [{ from: '2027-01-15', until: '2027-03-15' }]],
    [
      'é formada por pausas contíguas',
      [
        { from: '2027-02-15', until: '2027-02-28' },
        { from: '2027-02-01', until: '2027-02-14' },
      ],
    ],
  ])('Não deve cobrar quando a pausa %s', (_case, pauses) => {
    expect(draftMonthlyCharge(monthly(), '2027-02', pauses)).toBeNull();
  });

  test.each([
    ['o primeiro dia', [{ from: '2027-02-02', until: '2027-02-28' }]],
    ['o último dia', [{ from: '2027-02-01', until: '2027-02-27' }]],
    [
      'um dia no meio',
      [
        { from: '2027-02-01', until: '2027-02-13' },
        { from: '2027-02-15', until: '2027-02-28' },
      ],
    ],
  ])('Deve cobrar o valor cheio quando a pausa deixa %s livre', (_case, pauses) => {
    expect(draftMonthlyCharge(monthly(), '2027-02', pauses)).toMatchObject({
      periodStart: '2027-02-01',
      periodEnd: '2027-02-28',
      amountCents: 40_000,
    });
  });

  test('Não deve cobrar quando a pausa cobre todos os dias de contrato do mês', () => {
    const contract = monthly({ startsOn: '2027-02-10', endsOn: '2027-02-20' });
    const pauses = [{ from: '2027-02-10', until: '2027-02-20' }];
    expect(draftMonthlyCharge(contract, '2027-02', pauses)).toBeNull();
  });

  test.each(['2027-13', '2027-00'] as const)('Não deve aceitar o período %s', (period) => {
    expect(() => draftMonthlyCharge(monthly(), period, [])).toThrow(RangeError);
  });
});

describe('pacote', () => {
  const pack = { id: 'pack-1', priceCents: 56_000, lessonsPerPack: 8, studentName: 'Ana Souza' };

  test('Deve cobrar o pacote na data da compra', () => {
    expect(draftPackCharge(pack, '2027-02-03')).toEqual({
      contractId: 'pack-1',
      periodStart: '2027-02-03',
      periodEnd: '2027-02-03',
      dueOn: '2027-02-03',
      amountCents: 56_000,
      description: 'Pacote de 8 aulas — Ana Souza',
    });
  });

  test('Deve descrever no singular um pacote de uma aula', () => {
    const draft = draftPackCharge({ ...pack, lessonsPerPack: 1 }, '2027-02-03');
    expect(draft.description).toBe('Pacote de 1 aula — Ana Souza');
  });
});

describe('aulas avulsas', () => {
  test('Deve cobrar no mês seguinte as aulas dadas no período', () => {
    const lessons = [
      lesson('january', '2027-01-31'),
      lesson('first', '2027-02-01'),
      lesson('middle', '2027-02-14'),
      lesson('last', '2027-02-28'),
      lesson('march', '2027-03-01'),
    ];
    expect(draftPerLessonCharge(perLesson, lessons, '2027-02')).toEqual({
      contractId: 'per-lesson-1',
      periodStart: '2027-02-01',
      periodEnd: '2027-02-28',
      dueOn: '2027-03-01',
      amountCents: 24_000,
      description: 'Aulas avulsas fevereiro/2027 (3) — Ana Souza',
    });
  });

  test('Deve vencer em janeiro as aulas de dezembro', () => {
    const draft = draftPerLessonCharge(perLesson, [lesson('a', '2026-12-18')], '2026-12');
    expect(draft).toMatchObject({ periodEnd: '2026-12-31', dueOn: '2027-01-01' });
  });

  test('Deve contar uma única vez uma aula repetida', () => {
    const lessons = [lesson('a', '2027-02-02'), lesson('a', '2027-02-02')];
    expect(draftPerLessonCharge(perLesson, lessons, '2027-02')?.amountCents).toBe(8_000);
  });

  test.each([
    ['não há aulas', []],
    ['só há aulas de outro mês', [lesson('a', '2027-01-31')]],
  ])('Não deve cobrar quando %s', (_case, lessons) => {
    expect(draftPerLessonCharge(perLesson, lessons, '2027-02')).toBeNull();
  });
});

describe('valores em centavos', () => {
  test.each([
    ['mensalidade', () => draftMonthlyCharge(monthly({ priceCents: 100.5 }), '2027-02', [])],
    [
      'pacote',
      () =>
        draftPackCharge(
          { id: 'p', priceCents: Number.NaN, lessonsPerPack: 8, studentName: 'Ana' },
          '2027-02-01',
        ),
    ],
    [
      // Two lessons at half a cent add up to an integer, so the price itself must be checked.
      'aula avulsa',
      () =>
        draftPerLessonCharge(
          { ...perLesson, priceCents: 0.5 },
          [lesson('a', '2027-02-01'), lesson('b', '2027-02-02')],
          '2027-02',
        ),
    ],
  ])('Não deve aceitar valor não inteiro em %s', (_case, draft) => {
    expect(draft).toThrow(RangeError);
  });
});

describe('períodos a gerar', () => {
  test.each([
    ['2027-02-04', ['2027-01']],
    ['2027-02-05', ['2027-01', '2027-02']],
  ])('Deve gerar a cobrança cinco dias antes do vencimento em %s', (today, expected) => {
    expect(periodsDue(monthly(), today)).toEqual(expected);
  });

  test('Deve respeitar outra antecedência', () => {
    expect(periodsDue(monthly(), '2027-02-09', 0)).toEqual(['2027-01']);
    expect(periodsDue(monthly(), '2027-02-10', 0)).toEqual(['2027-01', '2027-02']);
  });

  test.each([
    ['2026-12-26', ['2026-12']],
    ['2026-12-27', ['2026-12', '2027-01']],
  ])('Deve atravessar a virada do ano em %s', (today, expected) => {
    const contract = monthly({ billingDay: 1, startsOn: '2026-12-01' });
    expect(periodsDue(contract, today, 5)).toEqual(expected);
  });

  test('Deve recuperar todos os períodos ainda não gerados', () => {
    const contract = monthly({ startsOn: '2026-11-20' });
    expect(periodsDue(contract, '2027-02-20')).toEqual([
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ]);
  });

  test('Não deve gerar antes do início do contrato', () => {
    const contract = monthly({ startsOn: '2027-02-15' });
    expect(periodsDue(contract, '2027-02-14')).toEqual([]);
    expect(periodsDue(contract, '2027-02-15')).toEqual(['2027-02']);
  });

  test('Não deve gerar períodos depois do fim do contrato', () => {
    const contract = monthly({ endsOn: '2027-02-05' });
    expect(periodsDue(contract, '2027-06-01')).toEqual(['2027-01', '2027-02']);
  });

  test('Não deve gerar para um contrato encerrado antes de começar', () => {
    const contract = monthly({ startsOn: '2027-02-10', endsOn: '2027-02-09' });
    expect(periodsDue(contract, '2027-03-01')).toEqual([]);
  });
});

describe('atraso', () => {
  test.each([
    ['2027-02-10', 0, false],
    ['2027-02-11', 0, true],
    ['2027-02-13', 3, false],
    ['2027-02-14', 3, true],
  ])('Deve avaliar em %s com %i dias de tolerância', (today, graceDays, expected) => {
    expect(isOverdue({ dueOn: '2027-02-10', status: 'pending' }, today, graceDays)).toBe(expected);
  });

  test('Deve manter em atraso uma cobrança já marcada', () => {
    expect(isOverdue({ dueOn: '2027-02-10', status: 'overdue' }, '2027-03-01', 0)).toBe(true);
  });

  test.each(['paid', 'canceled'])('Não deve considerar em atraso uma cobrança %s', (status) => {
    expect(isOverdue({ dueOn: '2027-02-10', status }, '2027-03-01', 0)).toBe(false);
  });
});
