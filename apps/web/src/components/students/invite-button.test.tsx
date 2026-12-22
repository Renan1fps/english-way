import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { InviteButton } from './invite-button';

const mocks = vi.hoisted(() => ({ POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { POST: mocks.POST } }));

const INVITE = {
  inviteUrl: 'http://localhost:3001/convite/token',
  whatsappUrl: 'https://wa.me/5511987654321?text=oi',
};

const invite = () =>
  userEvent.click(screen.getByRole('button', { name: 'Convidar para a área do aluno' }));

describe('Convite do aluno', () => {
  const chat = { opener: window, location: { href: '' }, close: vi.fn() };

  beforeEach(() => {
    vi.resetAllMocks();
    chat.location.href = '';
    vi.spyOn(window, 'open').mockReturnValue(chat as unknown as Window);
  });
  afterEach(() => vi.restoreAllMocks());

  test('Deve abrir o WhatsApp e mostrar o link para copiar', async () => {
    mocks.POST.mockResolvedValue(apiResult(INVITE, 201));
    renderWithQuery(<InviteButton studentId="s1" />);

    await invite();

    expect(await screen.findByLabelText('Link do convite')).toHaveValue(INVITE.inviteUrl);
    expect(chat.location.href).toBe(INVITE.whatsappUrl);
    expect(chat.opener).toBeNull();
  });

  test('Não deve deixar a janela em branco quando o convite é recusado', async () => {
    mocks.POST.mockResolvedValue(apiResult({ code: 'STUDENT_ALREADY_LINKED' }, 409));
    renderWithQuery(<InviteButton studentId="s1" />);

    await invite();

    await vi.waitFor(() => expect(chat.close).toHaveBeenCalled());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
