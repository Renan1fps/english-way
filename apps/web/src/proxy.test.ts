// @vitest-environment node
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { describe, expect, test } from 'vitest';
import { config, proxy } from './proxy';

const ORIGIN = 'http://web.test';

describe('proxy', () => {
  test('Deve redirecionar para /entrar quem não tem o cookie de sessão', () => {
    const response = proxy(new NextRequest(`${ORIGIN}/app/alunos`));
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(`${ORIGIN}/entrar?next=%2Fapp%2Falunos`);
  });

  test('Deve guardar o destino, com a consulta, de quem precisa entrar', () => {
    const response = proxy(new NextRequest(`${ORIGIN}/aluno/s1/aulas?aba=passadas`));

    const location = new URL(response.headers.get('location')!);

    expect(location.searchParams.get('next')).toBe('/aluno/s1/aulas?aba=passadas');
  });

  test('Deve dizer aos layouts qual página foi pedida, para uma sessão expirada', () => {
    const request = new NextRequest(`${ORIGIN}/aluno/s1`, {
      headers: { cookie: 'th_session=vencida', 'x-th-path': 'https://outro.test' },
    });

    const response = proxy(request);

    expect(response.headers.get('x-middleware-request-x-th-path')).toBe('/aluno/s1');
  });

  test('Deve deixar passar quem tem o cookie de sessão', () => {
    const request = new NextRequest(`${ORIGIN}/aluno`, {
      headers: { cookie: 'th_session=abc' },
    });
    const response = proxy(request);
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('x-middleware-next')).toBe('1');
  });

  test.each(['/app', '/app/alunos/1', '/aluno', '/aluno/aulas'])('Deve proteger %s', (url) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
  });

  test.each(['/entrar', '/cadastro', '/convite/abc', '/api/v1/health', '/', '/aplicativo'])(
    'Não deve proteger %s',
    (url) => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
    },
  );
});
