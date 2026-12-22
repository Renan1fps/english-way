import { findOpenSlots, pickMakeupCredit } from './makeup-booking';
import type { BookableCredit, BookingContext } from './makeup-booking';

const at = (time: string) => new Date(`2027-01-18T${time}:00Z`);
const interval = (from: string, until: string) => ({ startsAt: at(from), endsAt: at(until) });
const DAY = interval('00:00', '23:59');

const credit = (overrides: Partial<BookableCredit> = {}): BookableCredit => ({
  id: 'credit',
  expiresAt: new Date('2027-02-01T00:00:00Z'),
  durationMin: 60,
  contractId: 'contract',
  meetingUrl: null,
  ...overrides,
});

const context = (overrides: Partial<BookingContext> = {}): BookingContext => ({
  now: new Date('2027-01-15T12:00:00Z'),
  minNoticeHours: 24,
  credits: [credit()],
  availability: [interval('12:00', '14:00')],
  busy: [],
  held: [],
  ...overrides,
});

const startsOf = (overrides: Partial<BookingContext> = {}) =>
  findOpenSlots(context(overrides), DAY).map(({ startsAt }) =>
    startsAt.toISOString().slice(11, 16),
  );

describe('findOpenSlots', () => {
  test('Deve andar de 30 em 30 minutos enquanto a aula couber na janela', () => {
    expect(startsOf()).toEqual(['12:00', '12:30', '13:00']);
  });

  test('Deve remover os horários que colidem com aulas, mas aceitar os encostados', () => {
    const starts = startsOf({
      availability: [interval('12:00', '16:00')],
      busy: [interval('13:00', '14:00')],
    });

    expect(starts).toEqual(['12:00', '14:00', '14:30', '15:00']);
  });

  test('Não deve oferecer um horário que outra aula do contrato já ocupa', () => {
    const held = [{ contractId: 'contract', startsAt: at('12:30') }];

    expect(startsOf({ held })).toEqual(['12:00', '13:00']);
  });

  test('Deve ignorar o horário preso por outro contrato ou por aula sem contrato', () => {
    const held = [
      { contractId: 'other', startsAt: at('12:30') },
      { contractId: null, startsAt: at('13:00') },
    ];

    const starts = startsOf({ held, credits: [credit({ contractId: null })] });

    expect(starts).toEqual(['12:00', '12:30', '13:00']);
  });

  test('Deve ficar só dentro do período pedido e sem repetir horários', () => {
    const availability = [interval('12:00', '14:00'), interval('12:00', '14:00')];

    const slots = findOpenSlots(context({ availability }), interval('12:30', '13:00'));

    expect(slots).toEqual([{ startsAt: at('12:30'), durationMin: 60 }]);
  });

  test.each<[string, Partial<BookingContext>]>([
    ['sem reposições', { credits: [] }],
    ['com a reposição vencida', { credits: [credit({ expiresAt: at('12:00') })] }],
    ['sem a antecedência mínima', { minNoticeHours: 200 }],
  ])('Não deve oferecer horários %s', (_, overrides) => {
    expect(startsOf(overrides)).toEqual([]);
  });
});

describe('pickMakeupCredit', () => {
  test('Deve usar a reposição que vence primeiro', () => {
    const soon = credit({ id: 'soon', expiresAt: at('20:00') });

    const choice = pickMakeupCredit(at('12:00'), context({ credits: [credit(), soon] }));

    expect(choice).toEqual({ ok: true, credit: soon });
  });

  test('Deve passar para a reposição seguinte quando a aula da primeira não couber', () => {
    const long = credit({ id: 'long', expiresAt: at('20:00'), durationMin: 180 });

    const choice = pickMakeupCredit(at('12:00'), context({ credits: [long, credit()] }));

    expect(choice).toMatchObject({ ok: true, credit: { id: 'credit' } });
  });

  test.each<[string, Partial<BookingContext>]>([
    ['POLICY_MAKEUP_NONE', { credits: [] }],
    ['POLICY_MAKEUP_EXPIRED', { credits: [credit({ expiresAt: at('11:00') })] }],
    ['SLOT_IN_PAST', { now: at('12:00') }],
    ['SLOT_TOO_SOON', { now: at('11:00') }],
    ['SLOT_OUTSIDE_AVAILABILITY', { availability: [] }],
    ['SLOT_UNAVAILABLE', { busy: [interval('12:00', '13:00')] }],
  ])('Deve recusar com %s', (code, overrides) => {
    expect(pickMakeupCredit(at('12:00'), context(overrides))).toEqual({ ok: false, code });
  });

  test('Deve dar o motivo da reposição que vence primeiro', () => {
    const long = credit({ id: 'long', expiresAt: at('20:00'), durationMin: 180 });
    const busy = [interval('12:30', '13:00')];

    const choice = pickMakeupCredit(at('12:00'), context({ credits: [credit(), long], busy }));

    expect(choice).toEqual({ ok: false, code: 'SLOT_OUTSIDE_AVAILABILITY' });
  });
});
