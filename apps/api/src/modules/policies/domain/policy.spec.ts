import {
  defaultPolicy,
  evaluateCancellation,
  PolicyInvalidError,
  resolvePolicy,
  type Policy,
  type PolicyOverride,
} from '..';

const defaults: Policy = {
  cancellationNoticeHours: 24,
  lateCancelCountsAsGiven: true,
  makeupsPerMonth: 2,
  makeupExpiryDays: 30,
  packCreditExpiryDays: 90,
};
const lessonStartsAt = new Date('2027-01-20T17:00:00Z');

function cancel(input: Partial<Parameters<typeof evaluateCancellation>[0]> = {}) {
  return evaluateCancellation({
    policy: defaults,
    lessonStartsAt,
    canceledAt: new Date('2027-01-18T17:00:00Z'),
    canceledBy: 'student',
    makeupsGrantedThisMonth: 0,
    ...input,
  });
}

describe('resolvePolicy', () => {
  test('Deve usar a política padrão quando não há exceção', () => {
    const policy = resolvePolicy(defaults);
    expect(policy).toEqual(defaults);
    expect(policy).not.toBe(defaults);
  });

  test('Deve aplicar todos os campos da exceção, inclusive zero e false', () => {
    const override: Policy = {
      cancellationNoticeHours: 0,
      lateCancelCountsAsGiven: false,
      makeupsPerMonth: 0,
      makeupExpiryDays: 0,
      packCreditExpiryDays: 0,
    };
    expect(resolvePolicy(defaults, override)).toEqual(override);
  });

  test('Deve herdar o padrão nos campos indefinidos da exceção', () => {
    const override: PolicyOverride = {
      cancellationNoticeHours: 12,
      makeupsPerMonth: undefined,
      packCreditExpiryDays: undefined,
    };
    expect(resolvePolicy(defaults, override)).toEqual({
      ...defaults,
      cancellationNoticeHours: 12,
    });
  });

  test('Deve tratar packCreditExpiryDays nulo como crédito sem validade', () => {
    expect(resolvePolicy(defaults, { packCreditExpiryDays: null })).toEqual({
      ...defaults,
      packCreditExpiryDays: null,
    });
  });

  test.each<[keyof Policy, unknown]>([
    ['cancellationNoticeHours', -1],
    ['cancellationNoticeHours', null],
    ['makeupsPerMonth', 1.5],
    ['makeupExpiryDays', Number.NaN],
    ['makeupExpiryDays', '30'],
    ['packCreditExpiryDays', -90],
    ['lateCancelCountsAsGiven', null],
    ['lateCancelCountsAsGiven', 'true'],
  ])('Não deve aceitar %s igual a %p', (field, value) => {
    const resolve = () => resolvePolicy(defaults, { [field]: value });
    expect(resolve).toThrow(PolicyInvalidError);
    expect(resolve).toThrow(expect.objectContaining({ field }));
  });

  test('Não deve aceitar uma política padrão inválida', () => {
    expect(() => resolvePolicy({ ...defaults, makeupsPerMonth: -1 })).toThrow(PolicyInvalidError);
  });
});

describe('evaluateCancellation', () => {
  const onTime = { kind: 'on_time', grantsMakeup: true, refundsPackCredit: true };

  test.each([
    ['com folga', '2027-01-18T17:00:00Z'],
    ['exatamente no limite do prazo', '2027-01-19T17:00:00Z'],
  ])('Deve conceder reposição quando o aluno cancela %s', (_case, canceledAt) => {
    expect(cancel({ canceledAt: new Date(canceledAt) })).toEqual(onTime);
  });

  test.each([
    ['um segundo depois do prazo', '2027-01-19T17:00:01Z'],
    ['no início da aula', '2027-01-20T17:00:00Z'],
    ['depois do início da aula', '2027-01-20T17:05:00Z'],
  ])('Não deve conceder reposição quando o aluno cancela %s', (_case, canceledAt) => {
    expect(cancel({ canceledAt: new Date(canceledAt) })).toEqual({
      kind: 'late',
      countsAsGiven: true,
    });
  });

  test('Deve seguir a política sobre contar o cancelamento tardio como aula dada', () => {
    const outcome = cancel({
      policy: { ...defaults, lateCancelCountsAsGiven: false },
      canceledAt: lessonStartsAt,
    });
    expect(outcome).toEqual({ kind: 'late', countsAsGiven: false });
  });

  test.each([
    [1, true],
    [2, false],
    [3, false],
  ])('Deve respeitar o limite mensal com %i reposições concedidas', (granted, grantsMakeup) => {
    expect(cancel({ makeupsGrantedThisMonth: granted })).toEqual({ ...onTime, grantsMakeup });
  });

  test.each([
    ['dentro do prazo', '2027-01-18T17:00:00Z'],
    ['em cima da hora', '2027-01-20T16:59:00Z'],
    ['depois do início da aula', '2027-01-20T17:05:00Z'],
  ])(
    'Deve conceder reposição sem consumir o limite quando o professor cancela %s',
    (_case, canceledAt) => {
      const outcome = cancel({
        canceledBy: 'teacher',
        canceledAt: new Date(canceledAt),
        makeupsGrantedThisMonth: 2,
      });
      expect(outcome).toEqual(onTime);
    },
  );

  test.each([
    ['no início', '2027-01-20T17:00:00Z', 'on_time'],
    ['depois do início', '2027-01-20T17:00:00.001Z', 'late'],
  ])('Deve classificar o cancelamento %s quando não há antecedência mínima', (_, at, kind) => {
    const policy = { ...defaults, cancellationNoticeHours: 0 };
    expect(cancel({ policy, canceledAt: new Date(at) }).kind).toBe(kind);
  });
});

test('Deve oferecer a política inicial do produto', () => {
  expect(defaultPolicy()).toEqual({
    cancellationNoticeHours: 24,
    lateCancelCountsAsGiven: true,
    makeupsPerMonth: 1,
    makeupExpiryDays: 30,
    packCreditExpiryDays: 90,
  });
});
