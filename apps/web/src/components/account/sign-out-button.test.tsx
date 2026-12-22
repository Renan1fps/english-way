import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { SignOutButton } from './sign-out-button';

const mocks = vi.hoisted(() => ({ POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { POST: mocks.POST } }));

afterEach(() => vi.unstubAllGlobals());

test('Deve encerrar a sessão e ir para a tela de entrada', async () => {
  const assign = vi.fn();
  vi.stubGlobal('location', { ...window.location, assign });
  mocks.POST.mockResolvedValue(apiResult(undefined, 204));
  window.localStorage.setItem('th:log-draft:l1', 'nota privada');
  window.localStorage.setItem('outro', 'fica');
  renderWithQuery(<SignOutButton />);

  await userEvent.click(screen.getByRole('button', { name: 'Sair da conta' }));

  expect(mocks.POST).toHaveBeenCalledWith('/auth/logout');
  await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/entrar'));
  expect(window.localStorage.getItem('th:log-draft:l1')).toBeNull();
  expect(window.localStorage.getItem('outro')).toBe('fica');
});
