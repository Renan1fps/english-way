import * as React from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { PrivacySection } from './privacy-section';

const remove = vi.hoisted(() => vi.fn());

vi.mock('@/lib/api/client', () => ({ API_BASE_PATH: '/api/v1', api: { DELETE: remove } }));

beforeEach(() => remove.mockReset());

async function confirmWith(password: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Excluir conta' }));
  await user.type(screen.getByLabelText('Sua senha'), password);
  await user.click(screen.getByRole('button', { name: 'Excluir minha conta' }));
}

test('Deve oferecer o download dos dados', () => {
  renderWithQuery(<PrivacySection role="student" />);
  expect(screen.getByRole('link', { name: 'Baixar meus dados' })).toHaveAttribute(
    'href',
    '/api/v1/me/export',
  );
});

test.each([
  ['teacher', '/teacher/account'],
  ['student', '/student/account'],
] as const)('Deve excluir a conta de %s com a senha', async (role, path) => {
  remove.mockResolvedValue(apiResult(undefined, 204));
  const assign = vi.fn();
  vi.stubGlobal('location', { ...window.location, assign });
  window.localStorage.setItem('th:log-draft:l1', 'nota privada');
  renderWithQuery(<PrivacySection role={role} />);

  await confirmWith('minha-senha');

  expect(remove).toHaveBeenCalledWith(path, { body: { password: 'minha-senha' } });
  await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/'));
  expect(window.localStorage.getItem('th:log-draft:l1')).toBeNull();
  vi.unstubAllGlobals();
});

test('Não deve excluir com a senha errada', async () => {
  remove.mockResolvedValue(apiResult({ code: 'INVALID_PASSWORD' }, 422));
  renderWithQuery(<PrivacySection role="teacher" />);

  await confirmWith('errada');

  expect(await screen.findByRole('alert')).toHaveTextContent('Senha incorreta.');
});
