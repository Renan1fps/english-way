import { decodeCursor, encodeCursor, paginate } from './page';
import type { PageRequest } from './page';

type Item = { id: string; at: Date };

const item = (id: string, day: number): Item => ({ id, at: new Date(Date.UTC(2027, 0, day)) });
const items = [item('a', 1), item('b', 2), item('c', 2), item('d', 3)];

const request: PageRequest<Item> = {
  cursor: null,
  limit: 2,
  order: 'asc',
  positionOf: (entry) => entry,
};

describe('paginate', () => {
  test.each([
    ['asc' as const, items],
    ['desc' as const, [...items].reverse()],
  ])('Deve percorrer a lista em ordem %s sem repetir nem pular', (order, ordered) => {
    const first = paginate(ordered, { ...request, order });
    const cursor = decodeCursor(first.nextCursor!);
    const second = paginate(ordered, { ...request, order, cursor });
    expect([...first.items, ...second.items]).toEqual(ordered);
    expect(second.nextCursor).toBeNull();
  });
});

describe('decodeCursor', () => {
  test('Deve ler o que encodeCursor escreveu', () => {
    const position = { at: new Date('2027-01-04T13:00:00.000Z'), id: 'x' };
    expect(decodeCursor(encodeCursor(position))).toEqual(position);
  });

  test.each(['', 'abc', Buffer.from('not-a-date|x').toString('base64url')])(
    'Não deve aceitar o cursor "%s"',
    (cursor) => {
      expect(decodeCursor(cursor)).toBeNull();
    },
  );
});
