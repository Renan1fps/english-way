import { checkMakeupBooking } from '..';

type Booking = Parameters<typeof checkMakeupBooking>[0];

const now = new Date('2027-01-18T12:00:00Z');
const interval = (startsAt: string, endsAt: string) => ({
  startsAt: new Date(startsAt),
  endsAt: new Date(endsAt),
});
const credit = (id: string, expiresAt: string) => ({ id, expiresAt: new Date(expiresAt) });

function book(startsAt: string, input: Partial<Booking> = {}) {
  return checkMakeupBooking({
    now,
    requested: { startsAt: new Date(startsAt), durationMin: 60 },
    openCredits: [credit('open', '2027-02-20T00:00:00Z')],
    availability: [interval('2027-01-20T14:00:00Z', '2027-01-20T18:00:00Z')],
    busy: [],
    minNoticeHours: 24,
    ...input,
  });
}

describe('créditos de reposição', () => {
  test('Deve usar o crédito válido que expira primeiro', () => {
    const openCredits = [
      credit('later', '2027-03-01T00:00:00Z'),
      credit('expired', '2027-01-19T00:00:00Z'),
      credit('soonest', '2027-01-25T00:00:00Z'),
    ];
    expect(book('2027-01-20T15:00:00Z', { openCredits })).toEqual({
      ok: true,
      creditId: 'soonest',
    });
    expect(openCredits.map(({ id }) => id)).toEqual(['later', 'expired', 'soonest']);
  });

  test('Deve aceitar um crédito que expira logo após o início da aula', () => {
    const openCredits = [credit('open', '2027-01-20T15:00:00.001Z')];
    expect(book('2027-01-20T15:00:00Z', { openCredits })).toEqual({ ok: true, creditId: 'open' });
  });

  test('Não deve agendar sem crédito', () => {
    expect(book('2027-01-20T15:00:00Z', { openCredits: [] })).toEqual({
      ok: false,
      code: 'POLICY_MAKEUP_NONE',
    });
  });

  test.each([
    ['exatamente no início da aula', '2027-01-20T15:00:00Z'],
    ['antes da aula', '2027-01-19T00:00:00Z'],
  ])('Não deve aceitar um crédito que expira %s', (_case, expiresAt) => {
    const openCredits = [credit('old', expiresAt)];
    expect(book('2027-01-20T15:00:00Z', { openCredits })).toEqual({
      ok: false,
      code: 'POLICY_MAKEUP_EXPIRED',
    });
  });
});

describe('antecedência', () => {
  const availability = [interval('2027-01-18T00:00:00Z', '2027-01-20T00:00:00Z')];

  test('Deve aceitar um horário exatamente na antecedência mínima', () => {
    expect(book('2027-01-19T12:00:00Z', { availability })).toEqual({ ok: true, creditId: 'open' });
  });

  test.each([
    ['2027-01-19T11:59:59Z', 'SLOT_TOO_SOON'],
    ['2027-01-18T12:00:00Z', 'SLOT_IN_PAST'],
    ['2027-01-18T11:00:00Z', 'SLOT_IN_PAST'],
  ])('Não deve agendar em %s', (startsAt, code) => {
    expect(book(startsAt, { availability })).toEqual({ ok: false, code });
  });

  test('Deve aceitar um horário imediato quando não há antecedência mínima', () => {
    const result = book('2027-01-18T12:00:01Z', { availability, minNoticeHours: 0 });
    expect(result).toEqual({ ok: true, creditId: 'open' });
  });
});

describe('disponibilidade', () => {
  test.each(['2027-01-20T14:00:00Z', '2027-01-20T17:00:00Z'])(
    'Deve aceitar uma aula encostada na borda da janela, às %s',
    (startsAt) => {
      expect(book(startsAt)).toEqual({ ok: true, creditId: 'open' });
    },
  );

  test.each(['2027-01-20T13:59:00Z', '2027-01-20T17:01:00Z', '2027-01-21T15:00:00Z'])(
    'Não deve aceitar uma aula fora da janela, às %s',
    (startsAt) => {
      expect(book(startsAt)).toEqual({ ok: false, code: 'SLOT_OUTSIDE_AVAILABILITY' });
    },
  );

  test('Não deve juntar janelas vizinhas para acomodar a aula', () => {
    const availability = [
      interval('2027-01-20T14:00:00Z', '2027-01-20T15:00:00Z'),
      interval('2027-01-20T15:00:00Z', '2027-01-20T16:00:00Z'),
    ];
    expect(book('2027-01-20T14:30:00Z', { availability })).toEqual({
      ok: false,
      code: 'SLOT_OUTSIDE_AVAILABILITY',
    });
  });

  test('Deve aceitar uma aula em uma janela que atravessa a meia-noite', () => {
    const availability = [interval('2027-01-20T22:00:00Z', '2027-01-21T02:00:00Z')];
    const result = book('2027-01-20T23:30:00Z', { availability });
    expect(result).toEqual({ ok: true, creditId: 'open' });
  });
});

describe('conflitos com outras aulas', () => {
  test('Deve aceitar aulas que apenas encostam no horário pedido', () => {
    const busy = [
      interval('2027-01-20T14:00:00Z', '2027-01-20T15:00:00Z'),
      interval('2027-01-20T16:00:00Z', '2027-01-20T17:00:00Z'),
    ];
    expect(book('2027-01-20T15:00:00Z', { busy })).toEqual({ ok: true, creditId: 'open' });
  });

  test.each([
    ['cobre o começo', '2027-01-20T14:30:00Z', '2027-01-20T15:01:00Z'],
    ['cobre o fim', '2027-01-20T15:59:00Z', '2027-01-20T16:30:00Z'],
    ['fica dentro', '2027-01-20T15:15:00Z', '2027-01-20T15:45:00Z'],
    ['envolve tudo', '2027-01-20T14:00:00Z', '2027-01-20T17:00:00Z'],
    ['é idêntica', '2027-01-20T15:00:00Z', '2027-01-20T16:00:00Z'],
  ])('Não deve agendar sobre uma aula que %s', (_case, startsAt, endsAt) => {
    expect(book('2027-01-20T15:00:00Z', { busy: [interval(startsAt, endsAt)] })).toEqual({
      ok: false,
      code: 'SLOT_UNAVAILABLE',
    });
  });
});
