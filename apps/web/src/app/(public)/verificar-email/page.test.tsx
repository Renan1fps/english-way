import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import VerifyEmailPage from './page';

const mocks = vi.hoisted(() => ({ POST: vi.fn(), getMe: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { POST: mocks.POST } }));
vi.mock('@/lib/api/me', () => ({ getMe: mocks.getMe }));

const open = async (token?: string) =>
  renderWithQuery(await VerifyEmailPage({ searchParams: Promise.resolve({ token }) }));

describe('Confirmar e-mail', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getMe.mockResolvedValue({ id: 'u1' });
  });

  test('Deve reenviar o e-mail quando o link venceu', async () => {
    mocks.POST.mockResolvedValueOnce(apiResult({ code: 'TOKEN_INVALID' }, 400));
    mocks.POST.mockResolvedValueOnce(apiResult(undefined, 204));
    await open('velho');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar e-mail' }));

    await userEvent.click(await screen.findByRole('button', { name: 'Reenviar e-mail' }));

    expect(mocks.POST).toHaveBeenLastCalledWith('/auth/email/resend');
    expect(await screen.findByRole('status')).toHaveTextContent('E-mail enviado');
  });

  test('Deve pedir para entrar antes quem não tem sessão', async () => {
    mocks.getMe.mockResolvedValue(null);

    await open();

    expect(screen.getByRole('link', { name: 'Entrar para pedir um novo e-mail' })).toHaveAttribute(
      'href',
      '/entrar?next=%2Fapp',
    );
  });
});
