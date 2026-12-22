import { retentionEndDate } from './retention';

test.each([
  ['2027-01-15T12:00:00Z', '2032-01-15'],
  ['2028-02-29T00:00:00Z', '2033-03-01'],
])('Deve reter de %s até %s', (deletedAt, expected) => {
  expect(retentionEndDate(new Date(deletedAt))).toBe(expected);
});
