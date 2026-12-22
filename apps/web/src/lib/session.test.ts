import { describe, expect, test } from 'vitest';
import { safeNextPath, signInPath } from './session';

describe('Destino depois de entrar', () => {
  test.each(['/app', '/aluno/s1/pagamentos', '/app/aulas/l1?dia=2027-01-15#topo'])(
    'Deve aceitar o caminho %s',
    (path) => {
      expect(safeNextPath(path)).toBe(path);
    },
  );

  test.each([
    'https://outro.test',
    '//outro.test',
    '/\\outro.test',
    '/\t/outro.test',
    '/..//outro.test',
    'javascript:alert(1)',
    'app',
    '/entrar?next=/app',
    '',
    undefined,
    ['/app'],
  ])('Não deve aceitar %j', (next) => {
    expect(safeNextPath(next)).toBeNull();
    expect(signInPath(next)).toBe('/entrar');
  });

  test('Deve pôr o destino no endereço da entrada', () => {
    expect(signInPath('/aluno/s1?x=1')).toBe('/entrar?next=%2Faluno%2Fs1%3Fx%3D1');
  });
});
