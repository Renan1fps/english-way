import { monthKey } from '..';

test.each([
  ['America/Sao_Paulo', '2027-02-01T02:59:59Z', '2027-01'],
  ['America/Sao_Paulo', '2027-02-01T03:00:00Z', '2027-02'],
  // New York is UTC-5 in winter and UTC-4 during daylight saving time.
  ['America/New_York', '2027-03-01T04:59:59Z', '2027-02'],
  ['America/New_York', '2027-03-01T05:00:00Z', '2027-03'],
  ['America/New_York', '2027-04-01T03:59:59Z', '2027-03'],
  ['America/New_York', '2027-04-01T04:00:00Z', '2027-04'],
])('Deve usar o mês do calendário em %s para %s', (tz, instant, expected) => {
  expect(monthKey(new Date(instant), tz)).toBe(expected);
});

test.each([
  ['um fuso desconhecido', new Date('2027-01-01T00:00:00Z'), 'Mars/Olympus'],
  ['uma data inválida', new Date('invalid'), 'America/Sao_Paulo'],
])('Não deve gerar o mês para %s', (_case, date, tz) => {
  expect(() => monthKey(date, tz)).toThrow(RangeError);
});
