import { topErrors } from './errors';

const error = (content: string, day: number, correction: string | null = null) => ({
  id: `${content}-${day}`,
  content,
  correction,
  lessonStartsAt: new Date(Date.UTC(2027, 0, day)),
});

describe('topErrors', () => {
  test('Deve ordenar por frequência, com o texto da ocorrência mais recente', () => {
    const items = [
      error('he go', 4, 'he goes'),
      error('He  go', 11),
      error('I have 20 years', 18, 'I am 20'),
    ];
    expect(topErrors(items)).toEqual([
      { content: 'He  go', correction: 'he goes', count: 2 },
      { content: 'I have 20 years', correction: 'I am 20', count: 1 },
    ]);
  });

  test('Deve devolver no máximo 5, desempatando pelo mais recente', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f'].map((content, index) => error(content, index + 1));
    expect(topErrors(items).map(({ content }) => content)).toEqual(['f', 'e', 'd', 'c', 'b']);
  });
});
