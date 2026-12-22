import { exceedsRate, ratio, SERVER_ERROR_RULE, WEBHOOK_FAILURE_RULE } from './rates';

test.each([
  [{ total: 100, failed: 6 }, WEBHOOK_FAILURE_RULE, true],
  [{ total: 100, failed: 5 }, WEBHOOK_FAILURE_RULE, false],
  [{ total: 0, failed: 0 }, WEBHOOK_FAILURE_RULE, false],
  [{ total: 1000, failed: 21 }, SERVER_ERROR_RULE, true],
  [{ total: 1000, failed: 20 }, SERVER_ERROR_RULE, false],
  [{ total: 49, failed: 49 }, SERVER_ERROR_RULE, false],
])('Deve avaliar %o contra %o como %s', (counts, rule, expected) => {
  expect(exceedsRate(counts, rule)).toBe(expected);
});

test('Deve calcular a razão ou null sem denominador', () => {
  expect(ratio(1, 4)).toBe(0.25);
  expect(ratio(0, 0)).toBeNull();
});
