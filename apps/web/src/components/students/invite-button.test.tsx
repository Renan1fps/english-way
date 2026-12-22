import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import type { Student } from '@/lib/students';
import { InviteButton } from './invite-button';

const mocks = vi.hoisted(() => ({ POST: vi.fn(), PATCH: vi.fn(), refresh: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { POST: mocks.POST, PATCH: mocks.PATCH } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));

const STUDENT = {
  id: 's1',
  name: 'Ana',
  email: 'ana@example.com' as string | null,
  status: 'active',
} as Student;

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
    renderWithQuery(<InviteButton student={STUDENT} />);

    await invite();

    expect(await screen.findByLabelText('Link do convite')).toHaveValue(INVITE.inviteUrl);
    expect(chat.location.href).toBe(INVITE.whatsappUrl);
    expect(chat.opener).toBeNull();
  });

  test('Não deve deixar a janela em branco quando o convite é recusado', async () => {
    mocks.POST.mockResolvedValue(apiResult({ code: 'STUDENT_ALREADY_LINKED' }, 409));
    renderWithQuery(<InviteButton student={STUDENT} />);

    await invite();

    await vi.waitFor(() => expect(chat.close).toHaveBeenCalled());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('Deve enviar o convite por e-mail e mostrar o link novo', async () => {
    const mailed = { ...INVITE, inviteUrl: 'http://localhost:3001/convite/novo' };
    mocks.POST.mockResolvedValueOnce(apiResult(INVITE, 201)).mockResolvedValueOnce(
      apiResult(mailed, 201),
    );
    renderWithQuery(<InviteButton student={STUDENT} />);
    await invite();

    await userEvent.click(await screen.findByRole('button', { name: 'Enviar por e-mail' }));

    await vi.waitFor(() =>
      expect(screen.getByLabelText('Link do convite')).toHaveValue(mailed.inviteUrl),
    );
    expect(mocks.POST).toHaveBeenLastCalledWith('/teacher/students/{id}/invite', {
      params: { path: { id: 's1' } },
      body: { sendEmail: true },
    });
  });

  const noEmail = { ...STUDENT, email: null };

  test('Deve pedir o e-mail antes de convidar quem não tem, e então convidar', async () => {
    mocks.PATCH.mockResolvedValue(apiResult(STUDENT));
    mocks.POST.mockResolvedValue(apiResult({ ...INVITE, googleEnabled: true }, 201));
    renderWithQuery(<InviteButton student={noEmail} />);
    await invite();
    expect(mocks.POST).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('E-mail do aluno'), 'ana@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar e convidar' }));

    expect(await screen.findByLabelText('Link do convite')).toHaveValue(INVITE.inviteUrl);
    expect(mocks.PATCH).toHaveBeenCalledWith('/teacher/students/{id}', {
      params: { path: { id: 's1' } },
      body: { email: 'ana@example.com', status: 'active' },
    });
    expect(chat.location.href).toBe(INVITE.whatsappUrl);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  test.each([
    [true, 'só consegue entrar com uma conta Google'],
    [false, 'não vai conseguir entrar'],
  ])(
    'Deve avisar o que acontece com um convite sem e-mail (Google: %s)',
    async (googleEnabled, text) => {
      mocks.POST.mockResolvedValue(apiResult({ ...INVITE, googleEnabled }, 201));
      renderWithQuery(<InviteButton student={noEmail} />);
      await invite();

      await userEvent.click(screen.getByRole('button', { name: 'Convidar sem e-mail' }));

      expect(await screen.findByRole('note')).toHaveTextContent(text);
      expect(screen.queryByRole('button', { name: 'Enviar por e-mail' })).not.toBeInTheDocument();
    },
  );
});
