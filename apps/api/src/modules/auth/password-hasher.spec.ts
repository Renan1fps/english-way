import * as argon2 from 'argon2';
import { PasswordHasher } from './password-hasher';

jest.mock('argon2', () => {
  const actual = jest.requireActual<typeof import('argon2')>('argon2');
  return { ...actual, verify: jest.fn(actual.verify) };
});

const MIN_MEMORY_KIB = 19 * 1024;
const MIN_PASSES = 2;

let hasher: PasswordHasher;

beforeEach(() => {
  jest.clearAllMocks();
  hasher = new PasswordHasher();
});

test('Deve gerar um hash argon2id com custo no mínimo recomendado', async () => {
  const hash = await hasher.hash('correct horse');
  const [, algorithm, , params] = hash.split('$');
  const costs = Object.fromEntries((params ?? '').split(',').map((pair) => pair.split('=')));
  expect(algorithm).toBe('argon2id');
  expect(Number(costs.m)).toBeGreaterThanOrEqual(MIN_MEMORY_KIB);
  expect(Number(costs.t)).toBeGreaterThanOrEqual(MIN_PASSES);
  expect(hash).not.toContain('correct horse');
});

test('Deve usar um sal diferente a cada hash', async () => {
  expect(await hasher.hash('correct horse')).not.toBe(await hasher.hash('correct horse'));
});

test.each([
  ['a senha certa', 'correct horse', true],
  ['outra senha', 'battery staple', false],
  ['a senha com outra caixa', 'Correct horse', false],
])('Deve conferir %s', async (_case, attempt, expected) => {
  const hash = await hasher.hash('correct horse');
  expect(await hasher.verify(hash, attempt)).toBe(expected);
});

test('Não deve aceitar nenhuma senha sem um hash, mas deve gastar uma verificação', async () => {
  expect(await hasher.verify(null, 'anything')).toBe(false);
  expect(argon2.verify).toHaveBeenCalledWith(expect.stringMatching(/^\$argon2id\$/), 'anything');
});
