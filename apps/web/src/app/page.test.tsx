import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Me } from '@/lib/session';
import RootPage from './page';

const mocks = vi.hoisted(() => ({ hasCookie: vi.fn(), getMe: vi.fn(), redirect: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: async () => ({ has: mocks.hasCookie }) }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('@/lib/api/me', () => ({ getMe: mocks.getMe }));
vi.mock('@/components/landing/landing', () => ({ Landing: () => <h1>Página inicial</h1> }));

const ME: Me = {
  id: 'u1',
  name: 'Bianca',
  email: 'b@x.test',
  teacher: null,
  emailVerified: true,
  enrollments: [],
};
const TEACHER = { ...ME, teacher: { id: 't1' } as Me['teacher'] };
const STUDENT = { ...ME, enrollments: [{ studentId: 's1', teacherName: 'Bianca' }] };

const landing = () => screen.getByRole('heading', { name: 'Página inicial' });

describe('Raiz', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.hasCookie.mockReturnValue(true);
    mocks.redirect.mockImplementation((path: string) => {
      throw new Error(`redirect:${path}`);
    });
  });

  test('Deve mostrar a página inicial a quem não tem sessão, sem chamar a API', async () => {
    mocks.hasCookie.mockReturnValue(false);

    render(await RootPage());

    expect(landing()).toBeInTheDocument();
    expect(mocks.getMe).not.toHaveBeenCalled();
    expect(mocks.hasCookie).toHaveBeenCalledWith('th_session');
  });

  test.each([
    ['professor', TEACHER, '/app'],
    ['aluno', STUDENT, '/aluno'],
  ])('Deve levar o %s com sessão para %s', async (_role, me, home) => {
    mocks.getMe.mockResolvedValue(me);

    await expect(RootPage()).rejects.toThrow(`redirect:${home}`);
  });

  test('Deve mostrar a página inicial quando o cookie já não vale', async () => {
    mocks.getMe.mockResolvedValue(null);

    render(await RootPage());

    expect(landing()).toBeInTheDocument();
  });

  test('Deve mostrar a página inicial e registrar o erro quando a API não responde', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.getMe.mockRejectedValue(new Error('fetch failed'));

    render(await RootPage());

    expect(landing()).toBeInTheDocument();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
