import { scheduledFor } from './scheduled-for';

const EVERY_5_MINUTES = { cron: '*/5 * * * *', tz: 'America/Sao_Paulo' };
const DAILY_AT_6 = { cron: '0 6 * * *', tz: 'America/Sao_Paulo' };

test.each([
  [EVERY_5_MINUTES, '2027-01-15T12:05:00.000Z', '2027-01-15T12:05:00.000Z'],
  [EVERY_5_MINUTES, '2027-01-15T12:05:00.250Z', '2027-01-15T12:05:00.000Z'],
  [EVERY_5_MINUTES, '2027-01-15T12:09:59.000Z', '2027-01-15T12:05:00.000Z'],
  [DAILY_AT_6, '2027-01-15T09:00:12.000Z', '2027-01-15T09:00:00.000Z'],
  [DAILY_AT_6, '2027-01-15T08:00:00.000Z', '2027-01-14T09:00:00.000Z'],
])('Deve obter a ocorrência de %o para um job criado em %s', (schedule, createdAt, expected) => {
  expect(scheduledFor(schedule, new Date(createdAt))).toBe(expected);
});
