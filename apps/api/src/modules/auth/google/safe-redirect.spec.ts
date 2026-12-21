import { appUrlFor } from './safe-redirect';

const APP_URL = 'http://localhost:3001';

test.each([
  ['/app', 'http://localhost:3001/app'],
  ['/aluno/aulas?mes=2027-01#hoje', 'http://localhost:3001/aluno/aulas?mes=2027-01#hoje'],
])('Deve levar %s para dentro do app', (path, expected) => {
  expect(appUrlFor(path, APP_URL)).toBe(expected);
});

test.each([
  'https://evil.example',
  '//evil.example',
  '/\\evil.example',
  '/\t/evil.example',
  'evil.example',
  'javascript:alert(1)',
  '',
])('Não deve redirecionar para %j', (path) => {
  expect(appUrlFor(path, APP_URL)).toBeNull();
});

test('Não deve redirecionar sem um caminho', () => {
  expect(appUrlFor(undefined, APP_URL)).toBeNull();
});
