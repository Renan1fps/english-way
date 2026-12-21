import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import TeacherLayout from '@/app/(teacher)/app/layout';
import StudentLayout from '@/app/(student)/aluno/layout';

const location = vi.hoisted(() => ({ pathname: '/app' }));
vi.mock('next/navigation', () => ({ usePathname: () => location.pathname }));

const linksIn = (nav: HTMLElement) =>
  within(nav)
    .getAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')]);

describe('Layout do professor', () => {
  beforeEach(() => {
    location.pathname = '/app/alunos';
    render(<TeacherLayout>conteúdo</TeacherLayout>);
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
