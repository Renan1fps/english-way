import { isAllowedFile, sanitizeFilename } from './file-rules';

const OFFICE = 'application/vnd.openxmlformats-officedocument';

describe('isAllowedFile', () => {
  test.each([
    ['aula.pdf', 'application/pdf'],
    ['foto.JPG', 'image/jpeg'],
    ['foto.jpeg', 'image/jpeg'],
    ['mapa.png', 'image/png'],
    ['mapa.webp', 'image/webp'],
    ['anim.gif', 'image/gif'],
    ['audio.mp3', 'audio/mpeg'],
    ['audio.m4a', 'audio/mp4'],
    ['audio.ogg', 'audio/ogg'],
    ['audio.wav', 'audio/wav'],
    ['audio.webm', 'audio/webm'],
    ['lista.docx', `${OFFICE}.wordprocessingml.document`],
    ['slides.pptx', `${OFFICE}.presentationml.presentation`],
  ])('Deve aceitar %s como %s', (filename, mime) => {
    expect(isAllowedFile({ filename, mime })).toBe(true);
  });

  test.each([
    ['virus.exe', 'application/x-msdownload'],
    ['virus.exe', 'application/pdf'],
    ['pagina.html', 'text/html'],
    ['desenho.svg', 'image/svg+xml'],
    ['video.mp4', 'video/mp4'],
    ['sem-extensao', 'application/pdf'],
    ['pdf', ''],
  ])('Não deve aceitar %s como %s', (filename, mime) => {
    expect(isAllowedFile({ filename, mime })).toBe(false);
  });
});

describe('sanitizeFilename', () => {
  test.each([
    ['Lição 1 (revisão).pdf', 'Licao-1-revisao-.pdf'],
    ['../../etc/passwd', 'passwd'],
    ['C:\\Users\\ana\\aula.pdf', 'aula.pdf'],
    ['a"b\r\nc.pdf', 'a-b-c.pdf'],
    ['.env', 'env'],
    ['..', 'file'],
    ['', 'file'],
    ['日本', 'file'],
  ])('Deve transformar %j em %j', (filename, expected) => {
    expect(sanitizeFilename(filename)).toBe(expected);
  });

  test('Deve encurtar o nome sem perder a extensão', () => {
    const result = sanitizeFilename(`${'a'.repeat(200)}.pdf`);
    expect(result).toBe(`${'a'.repeat(96)}.pdf`);
  });

  test('Deve encurtar um nome sem extensão', () => {
    expect(sanitizeFilename('a'.repeat(200))).toHaveLength(100);
  });
});
