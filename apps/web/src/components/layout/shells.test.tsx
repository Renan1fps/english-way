import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import TeacherLayout from '@/app/(teacher)/app/layout';
import StudentLayout from '@/app/(student)/aluno/layout';

const location = vi.hoisted(() => ({ pathname: '/app' }));
vi.mock('next/navigation', () => ({
  usePathname: () => location.pathname,
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
const session = vi.hoisted(() => ({ getMe: vi.fn() }));
vi.mock('@/lib/api/me', () => session);

const teacherMe = {
  teacher: { subscriptionStatus: 'active', trialEndsAt: '2027-01-01T00:00:00Z' },
  enrollments: [],
};

const linksIn = (nav: HTMLElement) =>
  within(nav)
    .getAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')]);

describe('Layout do professor', () => {
  beforeEach(async () => {
    location.pathname = '/app/alunos';
    session.getMe.mockResolvedValue(teacherMe);
    render(await TeacherLayout({ children: 'conteúdo' }));
  });

  test('Deve mostrar a tela dentro da região principal', () => {
    expect(screen.getByRole('main')).toHaveTextContent('conteúdo');
  });

  test('Deve ter os mesmos cinco itens na barra lateral e na navegação inferior', () => {
    const [sidebar, bottom] = screen.getAllByRole('navigation', { name: 'Principal' });
    const expected = [
      ['Agenda', '/app'],
      ['Alunos', '/app/alunos'],
      ['Cobranças', '/app/cobrancas'],
      ['Materiais', '/app/materiais'],
      ['Configurações', '/app/configuracoes'],
    ];
    expect(linksIn(sidebar!)).toEqual(expected);
    expect(linksIn(bottom!)).toEqual(expected);
  });

  test('Deve indicar a página atual', () => {
    const current = screen.getAllByRole('link', { current: 'page' });
    expect(current.map((link) => link.textContent)).toEqual(['Alunos', 'Alunos']);
  });
});

describe('Layout do aluno', () => {
  test('Deve ter a navegação inferior com os cinco itens do aluno', () => {
    location.pathname = '/aluno';
    render(<StudentLayout>conteúdo</StudentLayout>);
    expect(linksIn(screen.getByRole('navigation', { name: 'Principal' }))).toEqual([
      ['Início', '/aluno'],
      ['Aulas', '/aluno/aulas'],
      ['Vocabulário', '/aluno/vocabulario'],
      ['Materiais', '/aluno/materiais'],
      ['Pagamentos', '/aluno/pagamentos'],
    ]);
    expect(screen.getByRole('main')).toHaveTextContent('conteúdo');
  });
});

describe('Acesso à área do professor', () => {
  test.each([
    [null, '/entrar'],
    [{ teacher: null, enrollments: [] }, '/entrar'],
    [{ teacher: null, enrollments: [{ studentId: 'a' }] }, '/aluno'],
  ])('Não deve abrir a área para quem não é professor (%#)', async (me, path) => {
    session.getMe.mockResolvedValue(me);

    await expect(TeacherLayout({ children: null })).rejects.toThrow(`redirect:${path}`);
  });

  test('Deve avisar quantos dias restam do teste', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-10T12:00:00Z') });
    session.getMe.mockResolvedValue({
      ...teacherMe,
      teacher: { subscriptionStatus: 'trialing', trialEndsAt: '2027-01-13T12:00:00Z' },
    });

    render(await TeacherLayout({ children: null }));

    expect(screen.getByRole('note')).toHaveTextContent('termina em 3 dias');
    vi.useRealTimers();
  });
});
