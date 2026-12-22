import { hasNameColumn, mapCsvRow } from './csv-row';

const HEADERS = ['nome', 'email', 'telefone', 'nivel', 'objetivos', 'cpf'];
const EMPTY = { email: null, phone: null, cefrLevel: null, goals: null, taxId: null };

const row = (cells: Partial<Record<string, string>>) =>
  mapCsvRow(
    HEADERS,
    HEADERS.map((header) => cells[header] ?? ''),
  );

test('Deve mapear e normalizar todos os campos', () => {
  const result = row({
    nome: ' Bruno Lima ',
    email: 'bruno@example.com',
    telefone: '(11) 98765-4321',
    nivel: 'b1',
    objetivos: 'Viajar',
    cpf: '529.982.247-25',
  });
  expect(result).toEqual({
    ok: true,
    student: {
      name: 'Bruno Lima',
      email: 'bruno@example.com',
      phone: '+5511987654321',
      cefrLevel: 'B1',
      goals: 'Viajar',
      taxId: '52998224725',
    },
  });
});

test('Deve deixar os campos vazios como null', () => {
  expect(row({ nome: 'Bruno' })).toEqual({ ok: true, student: { name: 'Bruno', ...EMPTY } });
});

test.each([
  [['Nome', 'E-mail', 'Celular', 'Nível', 'Goals', 'CPF']],
  [[' NAME ', 'EMAIL', 'WhatsApp', 'level', 'Objetivos', 'tax_id']],
  [['name', 'e-mail', 'Phone', 'NÍVEL', 'goals', 'Tax_ID']],
])('Deve reconhecer os cabeçalhos %j', (headers) => {
  const cells = ['Ana', 'ana@example.com', '11987654321', 'C2', 'Prova', '52998224725'];
  expect(mapCsvRow(headers, cells)).toEqual({
    ok: true,
    student: {
      name: 'Ana',
      email: 'ana@example.com',
      phone: '+5511987654321',
      cefrLevel: 'C2',
      goals: 'Prova',
      taxId: '52998224725',
    },
  });
});

test('Deve ignorar colunas desconhecidas e células que faltam', () => {
  const result = mapCsvRow(['idade', 'nome', 'email'], ['30', 'Ana']);
  expect(result).toEqual({ ok: true, student: { name: 'Ana', ...EMPTY } });
});

test('Deve usar a primeira coluna de telefone preenchida', () => {
  const result = mapCsvRow(['nome', 'telefone', 'celular'], ['Ana', '', '11987654321']);
  expect(result).toMatchObject({ student: { phone: '+5511987654321' } });
});

test.each([
  [{}, 'Nome é obrigatório'],
  [{ nome: 'a'.repeat(121) }, 'Nome deve ter até 120 caracteres'],
  [{ nome: 'A', email: 'ana@' }, 'E-mail inválido'],
  [{ nome: 'A', telefone: '1234' }, 'Telefone inválido'],
  [{ nome: 'A', nivel: 'D1' }, 'Nível deve ser A1, A2, B1, B2, C1 ou C2'],
  [{ nome: 'A', objetivos: 'a'.repeat(2001) }, 'Objetivos devem ter até 2000 caracteres'],
  [{ nome: 'A', cpf: '111.111.111-11' }, 'CPF inválido'],
])('Não deve aceitar %j', (cells, message) => {
  expect(row(cells)).toEqual({ ok: false, errors: [message] });
});

test('Deve listar todos os problemas da linha', () => {
  const result = row({ email: 'x', cpf: '1' });
  expect(result).toEqual({
    ok: false,
    errors: ['Nome é obrigatório', 'E-mail inválido', 'CPF inválido'],
  });
});

test.each([
  [['Name'], true],
  [['email', 'telefone'], false],
])('Deve saber se %j tem a coluna do nome', (headers, expected) => {
  expect(hasNameColumn(headers)).toBe(expected);
});
