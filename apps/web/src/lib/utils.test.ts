import { expect, test } from 'vitest';
import { cn } from './utils';

test('Deve manter o tamanho do texto junto com a cor', () => {
  expect(cn('text-primary-foreground', 'text-label')).toBe('text-primary-foreground text-label');
});

test.each([
  ['text-body text-label', 'text-label'],
  ['rounded-card rounded-pill', 'rounded-pill'],
])('Deve ficar com a última classe de %s', (classes, expected) => {
  expect(cn(classes)).toBe(expected);
});
