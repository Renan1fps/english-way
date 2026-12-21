import { FixedClock } from './fixed-clock';
import { SystemClock } from './system-clock';

afterEach(() => {
  jest.useRealTimers();
});

test('Deve informar o instante atual do sistema', () => {
  jest.useFakeTimers({ now: new Date('2027-03-01T10:00:00Z') });
  expect(new SystemClock().now()).toEqual(new Date('2027-03-01T10:00:00Z'));
});

test('Deve avançar e reposicionar o relógio fixo', () => {
  const clock = new FixedClock('2027-01-19T17:00:00Z');
  clock.advance(60_000);
  expect(clock.now()).toEqual(new Date('2027-01-19T17:01:00Z'));
  clock.set('2027-02-01T00:00:00Z');
  expect(clock.now()).toEqual(new Date('2027-02-01T00:00:00Z'));
});

test('Não deve permitir que o chamador altere o instante do relógio fixo', () => {
  const clock = new FixedClock('2027-01-19T17:00:00Z');
  clock.now().setUTCFullYear(2000);
  expect(clock.now()).toEqual(new Date('2027-01-19T17:00:00Z'));
});
