import fc from 'fast-check';
import { DateTime } from 'luxon';
import {
  countPausedDays,
  expandAvailability,
  expandSlots,
  intervalsOverlap,
  isDateInRanges,
} from '..';
import type { AvailabilityWindow, ExpandSlotsArgs, Weekday, WeeklySlot } from '..';

const SAO_PAULO = 'America/Sao_Paulo'; // UTC-3 all year
const NEW_YORK = 'America/New_York'; // 2027: DST from March 14 to November 7
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

const MONDAY_10H: WeeklySlot = { weekday: 1, start: '10:00', durationMin: 60 };
const THURSDAY_18H30: WeeklySlot = { weekday: 4, start: '18:30', durationMin: 45 };

/** Eight weeks of March and April 2027 in São Paulo, starting on a Monday. */
function slotArgs(overrides: Partial<ExpandSlotsArgs> = {}): ExpandSlotsArgs {
  return {
    slots: [MONDAY_10H, THURSDAY_18H30],
    timezone: SAO_PAULO,
    rangeStart: new Date('2027-03-01T03:00:00Z'),
    rangeEnd: new Date('2027-04-26T03:00:00Z'),
    startsOn: '2027-01-01',
    endsOn: null,
    pauses: [],
    ...overrides,
  };
}

function localDates(overrides: Partial<ExpandSlotsArgs>): string[] {
  return expandSlots(slotArgs(overrides)).map((occurrence) => occurrence.localDate);
}

function startsOf(overrides: Partial<ExpandSlotsArgs>): string[] {
  return expandSlots(slotArgs(overrides)).map((occurrence) => occurrence.startsAt.toISOString());
}

function interval(start: string, end: string): { startsAt: Date; endsAt: Date } {
  return { startsAt: new Date(start), endsAt: new Date(end) };
}

describe('expandSlots', () => {
  test('Deve gerar 16 aulas em 8 semanas com os instantes UTC corretos', () => {
    const occurrences = expandSlots(slotArgs());

    expect(occurrences).toHaveLength(16);
    expect(occurrences.slice(0, 3)).toEqual([
      { ...interval('2027-03-01T13:00Z', '2027-03-01T14:00Z'), localDate: '2027-03-01' },
      { ...interval('2027-03-04T21:30Z', '2027-03-04T22:15Z'), localDate: '2027-03-04' },
      { ...interval('2027-03-08T13:00Z', '2027-03-08T14:00Z'), localDate: '2027-03-08' },
    ]);
    expect(occurrences.at(-1)).toEqual({
      ...interval('2027-04-22T21:30Z', '2027-04-22T22:15Z'),
      localDate: '2027-04-22',
    });
  });

  test('Deve respeitar o início no meio da semana e o fim inclusivo no meio do período', () => {
    const dates = localDates({ startsOn: '2027-03-03', endsOn: '2027-03-15' });

    expect(dates).toEqual(['2027-03-04', '2027-03-08', '2027-03-11', '2027-03-15']);
  });

  test('Deve omitir todas as aulas de um mês inteiro pausado', () => {
    const dates = localDates({
      rangeEnd: new Date('2027-05-10T03:00:00Z'),
      pauses: [{ from: '2027-04-01', until: '2027-04-30' }],
    });

    expect(dates.filter((date) => date.startsWith('2027-04'))).toEqual([]);
    expect(dates.slice(-3)).toEqual(['2027-03-29', '2027-05-03', '2027-05-06']);
  });

  test('Deve tratar os limites da pausa como inclusivos', () => {
    const dates = localDates({ pauses: [{ from: '2027-03-08', until: '2027-03-11' }] });

    expect(dates.slice(0, 4)).toEqual(['2027-03-01', '2027-03-04', '2027-03-15', '2027-03-18']);
  });

  test('Deve comparar pausa e contrato com a data local, não com a data UTC', () => {
    const lateMonday: WeeklySlot = { weekday: 1, start: '22:00', durationMin: 60 };
    const args = { slots: [lateMonday], startsOn: '2027-03-08', endsOn: '2027-03-15' };

    const occurrences = expandSlots(slotArgs(args));

    expect(occurrences.map((occurrence) => occurrence.localDate)).toEqual([
      '2027-03-08',
      '2027-03-15',
    ]);
    expect(occurrences[0]?.startsAt).toEqual(new Date('2027-03-09T01:00Z'));
  });

  test.each([
    ['incluir a aula que começa em rangeStart', '2027-03-01T13:00Z', ['2027-03-01']],
    ['excluir a aula que começou antes de rangeStart', '2027-03-01T13:01Z', []],
  ])('Deve %s', (_, rangeStart, expected) => {
    const dates = localDates({
      rangeStart: new Date(rangeStart),
      rangeEnd: new Date('2027-03-02T00:00Z'),
    });

    expect(dates).toEqual(expected);
  });

  test('Não deve incluir a aula que começa em rangeEnd', () => {
    const dates = localDates({ rangeEnd: new Date('2027-03-04T21:30Z') });

    expect(dates).toEqual(['2027-03-01']);
  });

  test('Deve ordenar e manter uma única aula por instante, a mais longa', () => {
    const slots: WeeklySlot[] = [
      THURSDAY_18H30,
      MONDAY_10H,
      { ...MONDAY_10H, durationMin: 90 },
      MONDAY_10H,
    ];

    const occurrences = expandSlots(slotArgs({ slots, rangeEnd: new Date('2027-03-08T03:00Z') }));

    expect(occurrences).toEqual([
      { ...interval('2027-03-01T13:00Z', '2027-03-01T14:30Z'), localDate: '2027-03-01' },
      { ...interval('2027-03-04T21:30Z', '2027-03-04T22:15Z'), localDate: '2027-03-04' },
    ]);
  });

  test.each<[string, Partial<ExpandSlotsArgs>]>([
    ['sem horários', { slots: [] }],
    ['com intervalo invertido', { rangeEnd: new Date('2027-01-01T00:00Z') }],
    ['com contrato já encerrado', { endsOn: '2027-02-28' }],
  ])('Não deve gerar aulas %s', (_, overrides) => {
    expect(expandSlots(slotArgs(overrides))).toEqual([]);
  });

  test('Não deve aceitar um fuso horário desconhecido', () => {
    expect(() => expandSlots(slotArgs({ timezone: 'America/Atlantis' }))).toThrow(RangeError);
  });
});

describe('expandSlots no horário de verão', () => {
  test.each([
    [
      'adiantar',
      '2027-03-07',
      ['2027-03-07T15:00:00.000Z', '2027-03-14T14:00:00.000Z', '2027-03-21T14:00:00.000Z'],
    ],
    [
      'atrasar',
      '2027-10-31',
      ['2027-10-31T14:00:00.000Z', '2027-11-07T15:00:00.000Z', '2027-11-14T15:00:00.000Z'],
    ],
  ])('Deve manter o horário local quando o relógio %s', (_, firstSunday, expected) => {
    const rangeStart = new Date(`${firstSunday}T00:00Z`);

    const starts = startsOf({
      timezone: NEW_YORK,
      slots: [{ weekday: 7, start: '10:00', durationMin: 60 }],
      rangeStart,
      rangeEnd: new Date(rangeStart.getTime() + 21 * DAY_MS),
    });

    expect(starts).toEqual(expected);
  });

  test.each([
    [NEW_YORK, '2027-03-14', '01:59', '2027-03-14T06:59:00.000Z'],
    [NEW_YORK, '2027-03-14', '02:00', '2027-03-14T07:00:00.000Z'],
    [NEW_YORK, '2027-03-14', '02:30', '2027-03-14T07:00:00.000Z'],
    [NEW_YORK, '2027-03-14', '03:00', '2027-03-14T07:00:00.000Z'],
    ['America/Havana', '2027-03-14', '00:30', '2027-03-14T05:00:00.000Z'],
    ['Australia/Lord_Howe', '2027-10-03', '02:15', '2027-10-02T15:30:00.000Z'],
  ])(
    'Deve avançar para o próximo instante válido em %s no dia %s às %s',
    (timezone, date, start, expected) => {
      expect(startsOfDay(timezone, date, start)).toEqual([expected]);
    },
  );

  test.each([
    [NEW_YORK, '2027-11-07', '01:30', '2027-11-07T05:30:00.000Z'],
    ['Europe/London', '2027-10-31', '01:30', '2027-10-31T00:30:00.000Z'],
    ['Australia/Sydney', '2027-04-04', '02:30', '2027-04-03T15:30:00.000Z'],
  ])(
    'Deve usar o offset anterior para o horário repetido em %s no dia %s às %s',
    (timezone, date, start, expected) => {
      expect(startsOfDay(timezone, date, start)).toEqual([expected]);
    },
  );
});

/** Starts of a Sunday slot on a single local date, whatever its UTC date is. */
function startsOfDay(timezone: string, date: string, start: string): string[] {
  const midnight = new Date(`${date}T00:00Z`).getTime();
  return startsOf({
    timezone,
    slots: [{ weekday: 7, start, durationMin: 60 }],
    rangeStart: new Date(midnight - DAY_MS),
    rangeEnd: new Date(midnight + 2 * DAY_MS),
    startsOn: date,
    endsOn: date,
  });
}

describe('expandSlots com intervalos aleatórios', () => {
  const ZONES = [SAO_PAULO, NEW_YORK, 'Europe/London', 'Australia/Lord_Howe', 'Asia/Tokyo'];
  const BASE = Date.UTC(2027, 0, 1);

  const isoDate = (day: number) => new Date(BASE + day * DAY_MS).toISOString().slice(0, 10);
  const dateRange = (firstDay: number) =>
    fc
      .record({ offset: fc.integer({ min: -10, max: 100 }), days: fc.integer({ min: 0, max: 20 }) })
      .map(({ offset, days }) => ({
        from: isoDate(firstDay + offset),
        until: isoDate(firstDay + offset + days),
      }));
  // Hours 4 to 22 exist exactly once on every day of these zones, so the wall clock must match.
  const slot = fc.record({
    weekday: fc.integer({ min: 1, max: 7 }).map((day) => day as Weekday),
    start: fc
      .tuple(fc.integer({ min: 4, max: 22 }), fc.constantFrom('00', '15', '30', '45'))
      .map(([hour, minute]) => `${String(hour).padStart(2, '0')}:${minute}`),
    durationMin: fc.integer({ min: 15, max: 120 }),
  });
  // Contract dates and pauses are generated around the range, so that most cases have lessons.
  const args = fc.integer({ min: 0, max: 400 }).chain((firstDay) =>
    fc
      .record({
        slots: fc.array(slot, { minLength: 1, maxLength: 5 }),
        timezone: fc.constantFrom(...ZONES),
        hour: fc.integer({ min: 0, max: 23 }),
        hours: fc.integer({ min: 0, max: 100 * 24 }),
        startOffset: fc.integer({ min: -30, max: 20 }),
        contractDays: fc.option(fc.integer({ min: 0, max: 150 })),
        pauses: fc.array(dateRange(firstDay), { maxLength: 3 }),
      })
      .map(({ hour, hours, startOffset, contractDays, ...rest }) => {
        const rangeStart = new Date(BASE + firstDay * DAY_MS + hour * HOUR_MS);
        return {
          ...rest,
          rangeStart,
          rangeEnd: new Date(rangeStart.getTime() + hours * HOUR_MS),
          startsOn: isoDate(firstDay + startOffset),
          endsOn: contractDays === null ? null : isoDate(firstDay + startOffset + contractDays),
        };
      }),
  );

  test('Deve gerar apenas aulas válidas, dentro do intervalo e em ordem', () => {
    fc.assert(
      fc.property(args, (input) => {
        const occurrences = expandSlots(input);

        const starts = occurrences.map((occurrence) => occurrence.startsAt.getTime());
        expect(starts).toEqual([...new Set(starts)].sort((a, b) => a - b));
        for (const { startsAt, localDate } of occurrences) {
          const local = DateTime.fromJSDate(startsAt, { zone: input.timezone });
          expect(startsAt >= input.rangeStart && startsAt < input.rangeEnd).toBe(true);
          expect(local.toISODate()).toBe(localDate);
          expect(input.slots).toContainEqual(
            expect.objectContaining({ weekday: local.weekday, start: local.toFormat('HH:mm') }),
          );
          expect(localDate >= input.startsOn && localDate <= (input.endsOn ?? localDate)).toBe(
            true,
          );
          expect(isDateInRanges(localDate, input.pauses)).toBe(false);
        }
      }),
    );
  });

  test('Deve gerar o mesmo resultado quando o intervalo é dividido em dois', () => {
    fc.assert(
      fc.property(args, fc.double({ min: 0, max: 1, noNaN: true }), (input, fraction) => {
        const { rangeStart, rangeEnd } = input;
        const length = rangeEnd.getTime() - rangeStart.getTime();
        const middle = new Date(rangeStart.getTime() + Math.floor(length * fraction));

        const parts = [
          ...expandSlots({ ...input, rangeEnd: middle }),
          ...expandSlots({ ...input, rangeStart: middle }),
        ];

        expect(parts).toEqual(expandSlots(input));
      }),
    );
  });
});

describe('expandAvailability', () => {
  const MONDAY_MORNING: AvailabilityWindow = { weekday: 1, startTime: '08:00', endTime: '12:00' };

  function expand(windows: AvailabilityWindow[], start: string, end: string, zone = SAO_PAULO) {
    return expandAvailability(windows, zone, new Date(start), new Date(end));
  }

  test('Deve expandir as janelas em UTC, ordenadas e sem repetição', () => {
    const windows: AvailabilityWindow[] = [
      { weekday: 3, startTime: '14:00', endTime: '18:00' },
      MONDAY_MORNING,
      MONDAY_MORNING,
    ];

    const intervals = expand(windows, '2027-03-01T03:00Z', '2027-03-08T03:00Z');

    expect(intervals).toEqual([
      interval('2027-03-01T11:00Z', '2027-03-01T15:00Z'),
      interval('2027-03-03T17:00Z', '2027-03-03T21:00Z'),
    ]);
  });

  test('Deve encerrar a janela de 24:00 à meia-noite do dia seguinte', () => {
    const windows: AvailabilityWindow[] = [{ weekday: 1, startTime: '22:00', endTime: '24:00' }];

    const intervals = expand(windows, '2027-03-01T00:00Z', '2027-03-03T00:00Z');

    expect(intervals).toEqual([interval('2027-03-02T01:00Z', '2027-03-02T03:00Z')]);
  });

  test.each([
    ['em andamento em rangeStart', '2027-03-01T13:00Z', '2027-03-02T00:00Z', 1],
    ['que ultrapassa rangeEnd', '2027-03-01T00:00Z', '2027-03-01T11:01Z', 1],
    ['que termina em rangeStart', '2027-03-01T15:00Z', '2027-03-02T00:00Z', 0],
    ['que começa em rangeEnd', '2027-03-01T00:00Z', '2027-03-01T11:00Z', 0],
  ])('Deve considerar a janela %s apenas se houver sobreposição', (_, start, end, count) => {
    expect(expand([MONDAY_MORNING], start, end)).toHaveLength(count);
  });

  test.each([
    ['02:30', '03:30', [interval('2027-03-14T07:00Z', '2027-03-14T07:30Z')]],
    ['01:00', '02:30', [interval('2027-03-14T06:00Z', '2027-03-14T07:00Z')]],
    ['02:00', '03:00', []],
  ])('Deve ajustar a janela %s-%s à hora que não existe', (startTime, endTime, expected) => {
    const windows: AvailabilityWindow[] = [{ weekday: 7, startTime, endTime }];

    const intervals = expand(windows, '2027-03-14T00:00Z', '2027-03-15T00:00Z', NEW_YORK);

    expect(intervals).toEqual(expected);
  });

  test('Não deve aceitar um fuso horário desconhecido', () => {
    expect(() => expand([], '2027-03-01T00:00Z', '2027-03-02T00:00Z', 'Nowhere')).toThrow(
      RangeError,
    );
  });
});

describe('intervalsOverlap', () => {
  const lesson = interval('2027-03-01T10:00Z', '2027-03-01T11:00Z');

  test.each([
    ['parcial', '09:30', '10:30', true],
    ['contido', '10:15', '10:45', true],
    ['envolvente', '09:00', '12:00', true],
    ['encostado antes', '09:00', '10:00', false],
    ['encostado depois', '11:00', '12:00', false],
    ['separado', '13:00', '14:00', false],
  ])('Deve avaliar o intervalo %s', (_, start, end, expected) => {
    const other = interval(`2027-03-01T${start}Z`, `2027-03-01T${end}Z`);

    expect(intervalsOverlap(lesson, other)).toBe(expected);
    expect(intervalsOverlap(other, lesson)).toBe(expected);
  });
});

describe('isDateInRanges', () => {
  const ranges = [{ from: '2027-03-10', until: '2027-03-20' }];

  test.each([
    ['2027-03-09', false],
    ['2027-03-10', true],
    ['2027-03-20', true],
    ['2027-03-21', false],
  ])('Deve avaliar a data %s', (date, expected) => {
    expect(isDateInRanges(date, ranges)).toBe(expected);
  });
});

describe('countPausedDays', () => {
  const april = { from: '2027-04-01', until: '2027-04-30' };

  test.each([
    ['sem pausas', [], 0],
    ['com o mês inteiro pausado', [april], 30],
    ['com pausa que começa antes do período', [{ from: '2027-03-20', until: '2027-04-05' }], 5],
    ['com pausa que termina depois do período', [{ from: '2027-04-29', until: '2027-05-10' }], 2],
    ['com pausa fora do período', [{ from: '2027-05-01', until: '2027-05-10' }], 0],
    [
      'com pausas sobrepostas contadas uma vez',
      [
        { from: '2027-04-10', until: '2027-04-15' },
        { from: '2027-04-13', until: '2027-04-17' },
      ],
      8,
    ],
  ])('Deve contar os dias %s', (_, pauses, expected) => {
    expect(countPausedDays(april, pauses)).toBe(expected);
  });

  test('Não deve contar dias em um período invertido', () => {
    const inverted = { from: april.until, until: april.from };

    expect(countPausedDays(inverted, [april])).toBe(0);
  });
});
