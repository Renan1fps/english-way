import { toSharedLog } from './sharing';

const log = {
  topic: 'Travel',
  homework: 'Page 10',
  homeworkShared: true,
  notesShared: 'Great class',
  notesPrivate: 'secret',
};
const word = { kind: 'vocabulary' as const, content: 'gate', correction: null, shared: true };

describe('toSharedLog', () => {
  test('Deve devolver só os campos e itens compartilhados', () => {
    const hidden = { ...word, content: 'hidden', shared: false };
    expect(toSharedLog(log, [word, hidden])).toEqual({
      topic: 'Travel',
      homework: 'Page 10',
      notesShared: 'Great class',
      items: [{ kind: 'vocabulary', content: 'gate', correction: null }],
    });
  });

  test('Não deve revelar a lição de casa que não foi compartilhada', () => {
    expect(toSharedLog({ ...log, homeworkShared: false }, []).homework).toBeNull();
  });
});
