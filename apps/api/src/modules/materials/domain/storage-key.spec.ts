import { buildStorageKey, filenameOf, isTeacherKey } from './storage-key';

const TEACHER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const UPLOAD = '33333333-3333-4333-8333-333333333333';

describe('storage key', () => {
  const key = buildStorageKey({ teacherId: TEACHER, uploadId: UPLOAD, filename: '../Aula 1.pdf' });

  test('Deve montar a chave dentro da pasta do professor', () => {
    expect(key).toBe(`teachers/${TEACHER}/materials/${UPLOAD}/Aula-1.pdf`);
    expect(isTeacherKey(key, TEACHER)).toBe(true);
    expect(filenameOf(key)).toBe('Aula-1.pdf');
  });

  test.each([
    ['de outro professor', key.replace(TEACHER, OTHER)],
    ['sem o id do upload', `teachers/${TEACHER}/materials/aula.pdf`],
    ['com caminho relativo', `teachers/${TEACHER}/materials/${UPLOAD}/../x.pdf`],
    ['com pasta a mais', `${key}/x.pdf`],
    ['vazia', ''],
  ])('Não deve aceitar uma chave %s', (_case, foreign) => {
    expect(isTeacherKey(foreign, TEACHER)).toBe(false);
  });
});
