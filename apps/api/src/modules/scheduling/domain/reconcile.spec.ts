import { planReconcile } from './reconcile';
import type { ContractLesson, ReconcileInput } from './reconcile';

const NOW = new Date('2027-01-15T12:00:00Z');
const MONDAY = new Date('2027-01-18T13:00:00Z');
const LINK = 'https://meet.example.com/aula';

const lesson = (overrides: Partial<ContractLesson> = {}): ContractLesson => ({
  startsAt: MONDAY,
  durationMin: 60,
  status: 'scheduled',
  isMakeup: false,
  generatedFor: MONDAY,
  editedAt: null,
  meetingUrl: null,
  ...overrides,
});

const occurrence = (startsAt = MONDAY, durationMin = 60) => ({
  startsAt,
  endsAt: new Date(startsAt.getTime() + durationMin * 60_000),
  localDate: startsAt.toISOString().slice(0, 10),
});

const plan = (booked: ContractLesson, input: Partial<ReconcileInput<ContractLesson>> = {}) =>
  planReconcile({
    lessons: [booked],
    occurrences: [occurrence()],
    newPause: null,
    meetingUrl: null,
    timezone: 'America/Sao_Paulo',
    now: NOW,
    ...input,
  });

const PAUSE = { from: '2027-01-18', until: '2027-01-18' };

describe('planReconcile', () => {
  test('Deve manter a aula que o horário ainda pede', () => {
    expect(plan(lesson())).toEqual({ obsolete: [], toCancel: [], outdatedLink: [] });
  });

  test.each([
    ['sem ocorrência', []],
    ['com a ocorrência em outro horário', [occurrence(new Date('2027-01-18T14:00:00Z'))]],
    ['com outra duração', [occurrence(MONDAY, 30)]],
  ])('Deve remover a aula gerada %s', (_case, occurrences) => {
    const booked = lesson();
    expect(plan(booked, { occurrences }).obsolete).toEqual([booked]);
  });

  test.each<[string, Partial<ContractLesson>]>([
    ['alterada pelo professor', { editedAt: NOW }],
    ['criada à mão', { generatedFor: null }],
    ['de reposição', { isMakeup: true }],
    ['cancelada', { status: 'canceled' }],
    ['concluída', { status: 'completed' }],
    ['que já começou', { startsAt: new Date('2027-01-15T11:00:00Z') }],
  ])('Não deve remover uma aula %s', (_case, overrides) => {
    expect(plan(lesson(overrides), { occurrences: [] }).obsolete).toEqual([]);
  });

  test.each<[string, Partial<ContractLesson>]>([
    ['gerada', {}],
    ['alterada pelo professor', { editedAt: NOW }],
    ['criada à mão', { generatedFor: null }],
  ])('Deve remover de uma pausa nova a aula %s', (_case, overrides) => {
    const booked = lesson(overrides);
    expect(plan(booked, { newPause: PAUSE }).obsolete).toEqual([booked]);
  });

  test('Deve cancelar, sem remover, a aula trazida de uma data fora da pausa', () => {
    const booked = lesson({ generatedFor: new Date('2027-01-25T13:00:00Z'), editedAt: NOW });
    expect(plan(booked, { newPause: PAUSE })).toMatchObject({ obsolete: [], toCancel: [booked] });
  });

  test('Não deve remover uma reposição dentro da pausa', () => {
    expect(plan(lesson({ isMakeup: true }), { newPause: PAUSE }).obsolete).toEqual([]);
  });

  test('Deve atualizar o link de uma aula intocada', () => {
    const booked = lesson();
    expect(plan(booked, { meetingUrl: LINK }).outdatedLink).toEqual([booked]);
  });

  test.each<[string, Partial<ContractLesson>]>([
    ['que já tem o link', { meetingUrl: LINK }],
    ['alterada pelo professor', { editedAt: NOW }],
  ])('Não deve trocar o link de uma aula %s', (_case, overrides) => {
    expect(plan(lesson(overrides), { meetingUrl: LINK }).outdatedLink).toEqual([]);
  });
});
