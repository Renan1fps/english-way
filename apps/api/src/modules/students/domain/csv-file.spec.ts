import { readCsv } from './csv-file';

const BOM = '\uFEFF';

test.each([
  ['vírgula', 'nome,email\nJoão,j@example.com\n'],
  ['ponto e vírgula', 'nome;email\r\nJoão;j@example.com\r\n'],
  ['BOM', `${BOM}nome;email\nJoão;j@example.com`],
])('Deve ler um arquivo com %s', (_case, text) => {
  expect(readCsv(Buffer.from(text, 'utf8'))).toEqual({
    headers: ['nome', 'email'],
    lines: [{ row: 2, cells: ['João', 'j@example.com'] }],
  });
});

test('Deve recorrer ao Latin-1 quando o arquivo não é UTF-8', () => {
  const file = readCsv(Buffer.from('nome;nível\nJoão;B1', 'latin1'));
  expect(file).toEqual({
    headers: ['nome', 'nível'],
    lines: [{ row: 2, cells: ['João', 'B1'] }],
  });
});

test('Deve pular linhas vazias mantendo a numeração da planilha', () => {
  const file = readCsv(Buffer.from('nome;email\n\n;\nAna;\n'));
  expect(file?.lines).toEqual([{ row: 4, cells: ['Ana', ''] }]);
});

test('Deve respeitar aspas, inclusive com o separador e aspas soltas', () => {
  const file = readCsv(Buffer.from('"nome, completo";objetivos\nJoão "Joca";"a; b\nc"'));
  expect(file).toEqual({
    headers: ['nome, completo', 'objetivos'],
    lines: [{ row: 2, cells: ['João "Joca"', 'a; b\nc'] }],
  });
});

test('Deve devolver um arquivo vazio sem cabeçalho', () => {
  expect(readCsv(Buffer.from(''))).toEqual({ headers: [], lines: [] });
});

test('Não deve aceitar aspas sem fechamento', () => {
  expect(readCsv(Buffer.from('nome\n"Ana'))).toBeNull();
});
