import { countByMonth, dedupeVocabulary } from './vocabulary';

const item = (id: string, content: string, date: string) => ({
  id,
  content,
  lessonStartsAt: new Date(date),
});

describe('dedupeVocabulary', () => {
  test('Deve manter a ocorrência mais recente de cada palavra, ignorando caixa e espaços', () => {
    const old = item('a', 'Look  forward to', '2027-01-04T13:00:00Z');
    const recent = item('b', ' look forward to ', '2027-01-11T13:00:00Z');
    const other = item('c', 'deadline', '2027-01-04T13:00:00Z');
    expect(dedupeVocabulary([old, other, recent])).toEqual([recent, other]);
  });

  test('Deve ordenar pelo id as palavras da mesma aula', () => {
    const first = item('a', 'one', '2027-01-04T13:00:00Z');
    const second = item('b', 'two', '2027-01-04T13:00:00Z');
    expect(dedupeVocabulary([first, second])).toEqual([second, first]);
  });
});

describe('countByMonth', () => {
  test('Deve contar por mês no fuso informado, do mais antigo ao mais novo', () => {
    const items = [
      item('a', 'one', '2027-03-05T13:00:00Z'),
      // Still January in São Paulo.
      item('b', 'two', '2027-02-01T01:00:00Z'),
      item('c', 'three', '2027-01-04T13:00:00Z'),
    ];
    expect(countByMonth(items, 'America/Sao_Paulo')).toEqual([
      { month: '2027-01', count: 2 },
      { month: '2027-03', count: 1 },
    ]);
  });
});
