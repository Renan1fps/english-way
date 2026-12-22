import { describe, expect, test } from 'vitest';
import { fileProblem, formatSize, MAX_FILE_SIZE_BYTES, mimeOf } from './materials';

const file = (name: string, type: string, size = 10) => ({ name, type, size });

describe('Arquivos aceitos', () => {
  test.each([
    ['aula.pdf', 'application/pdf', 'application/pdf'],
    ['foto.JPG', 'image/jpeg', 'image/jpeg'],
    ['voz.m4a', 'audio/x-m4a', 'audio/mp4'],
    ['voz.ogg', '', 'audio/ogg'],
  ])('Deve aceitar %s (%s)', (name, type, mime) => {
    expect(mimeOf(file(name, type))).toBe(mime);
  });

  test.each([
    ['virus.exe', 'application/x-msdownload'],
    ['filme.mp4', 'video/mp4'],
    ['foto.pdf', 'image/png'],
    ['sem-extensao', ''],
  ])('Não deve aceitar %s (%s)', (name, type) => {
    expect(mimeOf(file(name, type))).toBeNull();
  });

  test('Deve aceitar exatamente 20 MB e recusar um byte a mais ou um arquivo vazio', () => {
    const pdf = (size: number) => fileProblem(file('a.pdf', 'application/pdf', size));

    expect(pdf(MAX_FILE_SIZE_BYTES)).toBeNull();
    expect(pdf(MAX_FILE_SIZE_BYTES + 1)).toContain('20 MB');
    expect(pdf(0)).toContain('vazio');
  });

  test.each([
    [10, '1 KB'],
    [2048, '2 KB'],
    [1_572_864, '1,5 MB'],
  ])('Deve escrever %i bytes como %s', (bytes, text) => {
    expect(formatSize(bytes)).toBe(text);
  });
});
