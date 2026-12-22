import { expect, test } from 'vitest';
import { isActiveNavItem, studentNav, TEACHER_NAV, type NavItem } from './nav-items';

const activeLabels = (items: NavItem[], pathname: string) =>
  items.filter((item) => isActiveNavItem(pathname, item)).map((item) => item.label);

test.each([
  ['/app', 'Agenda'],
  ['/app/agenda', 'Agenda'],
  ['/app/aulas/1/registro', 'Agenda'],
  ['/app/alunos', 'Alunos'],
  ['/app/alunos/1/contratos', 'Alunos'],
  ['/app/configuracoes/politica', 'Configurações'],
])('Deve marcar em %s o item %s do professor', (pathname, label) => {
  expect(activeLabels(TEACHER_NAV, pathname)).toEqual([label]);
});

test.each([
  ['/aluno/s1', 'Início'],
  ['/aluno/s1/aulas', 'Aulas'],
  ['/aluno/s1/aulas/l1', 'Aulas'],
  ['/aluno/s1/reposicoes', 'Aulas'],
  ['/aluno/s1/pagamentos', 'Pagamentos'],
])('Deve marcar em %s o item %s do aluno', (pathname, label) => {
  expect(activeLabels(studentNav('s1'), pathname)).toEqual([label]);
});

test('Não deve marcar um item só porque o endereço começa com as mesmas letras', () => {
  expect(activeLabels(TEACHER_NAV, '/app/alunos-antigos')).toEqual([]);
});
