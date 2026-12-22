import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { renderWithQuery } from '@/test/render';
import TeacherLayout from '@/app/(teacher)/app/layout';
import StudentLayout from '@/app/(student)/aluno/[sid]/layout';

const location = vi.hoisted(() => ({ pathname: '/app' }));
vi.mock('next/navigation', () => ({
  usePathname: () => location.pathname,
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
  notFound: () => {
    throw new Error('not-found');
  },
}));
const session = vi.hoisted(() => ({ getMe: vi.fn() }));
vi.mock('@/lib/api/me', () => session);
vi.mock('server-only', () => ({}));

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
    renderWithQuery(await TeacherLayout({ children: 'conteúdo' }));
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

const studentMe = { teacher: null, enrollments: [{ studentId: 's1' }] };
const studentLayout = (sid: string) =>
  StudentLayout({ children: 'conteúdo', params: Promise.resolve({ sid }) });

describe('Layout do aluno', () => {
  test('Deve ter a navegação inferior com os cinco itens da matrícula', async () => {
    location.pathname = '/aluno/s1';
    session.getMe.mockResolvedValue(studentMe);

    render(await studentLayout('s1'));

    expect(linksIn(screen.getByRole('navigation', { name: 'Principal' }))).toEqual([
      ['Início', '/aluno/s1'],
      ['Aulas', '/aluno/s1/aulas'],
      ['Vocabulário', '/aluno/s1/vocabulario'],
      ['Materiais', '/aluno/s1/materiais'],
      ['Pagamentos', '/aluno/s1/pagamentos'],
    ]);
    expect(screen.getByRole('main')).toHaveTextContent('conteúdo');
  });

  test.each([
    [null, 'redirect:/entrar'],
    [studentMe, 'not-found'],
  ])('Não deve abrir a área de uma matrícula que não é do usuário (%#)', async (me, error) => {
    session.getMe.mockResolvedValue(me);

    await expect(studentLayout('outra')).rejects.toThrow(error);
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

    renderWithQuery(await TeacherLayout({ children: null }));

    expect(screen.getByRole('note')).toHaveTextContent('termina em 3 dias');
    vi.useRealTimers();
  });
});
