import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import InvitePage from '@/app/(public)/convite/[token]/page';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn(), replace: vi.fn(), getMe: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { POST: mocks.POST } }));
vi.mock('@/lib/api/server', () => ({
  createServerApiClient: () => Promise.resolve({ GET: mocks.GET }),
}));
vi.mock('@/lib/api/me', () => ({ getMe: mocks.getMe }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: vi.fn() }),
}));

const PREVIEW = {
  teacherName: 'Marina Duarte',
  studentName: 'João',
  email: 'joao@example.com' as string | null,
  hasAccount: false,
  googleEnabled: true,
};

const openInvite = async (preview: object = {}) => {
  mocks.GET.mockResolvedValue(apiResult({ ...PREVIEW, ...preview }));
  renderWithQuery(await InvitePage({ params: Promise.resolve({ token: 'abc' }) }));
};

const typePassword = async (label: string, button: string) => {
  await userEvent.type(screen.getByLabelText(label), 'senha-segura-123');
  await userEvent.click(screen.getByRole('button', { name: button }));
};

describe('Convite', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getMe.mockResolvedValue(null);
    mocks.POST.mockResolvedValue(apiResult(undefined, 204));
  });

  test('Deve criar a senha, aceitar e entrar na área do aluno', async () => {
    await openInvite();

    await typePassword('Criar senha', 'Criar senha e entrar');

    expect(mocks.POST).toHaveBeenCalledWith('/auth/invites/{token}/accept', {
      params: { path: { token: 'abc' } },
      body: { password: 'senha-segura-123' },
    });
    expect(mocks.replace).toHaveBeenCalledWith('/aluno');
    expect(screen.getByRole('link', { name: 'Continuar com Google' })).toHaveAttribute(
      'href',
      '/api/v1/auth/google?invite=abc',
    );
  });

  test('Deve pedir um novo link quando o convite não vale mais', async () => {
    mocks.GET.mockResolvedValue(apiResult({ code: 'INVITE_INVALID' }, 404));

    renderWithQuery(await InvitePage({ params: Promise.resolve({ token: 'velho' }) }));

    expect(screen.getByRole('heading', { name: 'Este convite não vale mais' })).toBeInTheDocument();
    expect(screen.getByText(/Peça um novo link ao seu professor/)).toBeInTheDocument();
  });

  test('Deve entrar na conta que já existe e só então aceitar', async () => {
    await openInvite({ hasAccount: true });

    await typePassword('Senha', 'Entrar e aceitar');

    expect(mocks.POST.mock.calls.map(([path]) => path)).toEqual([
      '/auth/login',
      '/auth/invites/{token}/accept',
    ]);
    expect(mocks.replace).toHaveBeenCalledWith('/aluno');
  });

  test('Deve passar a pedir o login quando a conta já existia', async () => {
    mocks.POST.mockResolvedValue(apiResult({ code: 'ACCOUNT_EXISTS_LOGIN_REQUIRED' }, 409));
    await openInvite();

    await typePassword('Criar senha', 'Criar senha e entrar');

    expect(await screen.findByRole('button', { name: 'Entrar e aceitar' })).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  test('Não deve oferecer criar senha a um convite sem e-mail, e explicar o Google', async () => {
    await openInvite({ email: null });

    expect(screen.queryByLabelText('Criar senha')).not.toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('só dá para entrar com uma conta Google');
    expect(screen.getByRole('link', { name: 'Continuar com Google' })).toBeInTheDocument();
  });

  test('Deve dizer como resolver um convite sem e-mail quando não há Google', async () => {
    await openInvite({ email: null, googleEnabled: false });

    expect(screen.getByRole('note')).toHaveTextContent('cadastrar o seu e-mail');
    expect(screen.queryByRole('link', { name: 'Continuar com Google' })).not.toBeInTheDocument();
  });

  test('Não deve mostrar o Google quando ele não está configurado', async () => {
    await openInvite({ googleEnabled: false });

    expect(screen.getByRole('button', { name: 'Criar senha e entrar' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Continuar com Google' })).not.toBeInTheDocument();
  });

  test('Deve apagar o que o aplicativo guardou ao sair para usar outra conta', async () => {
    mocks.getMe.mockResolvedValue({ email: 'outra@example.com' });
    window.localStorage.setItem('th:log-draft:l1', 'nota privada');
    await openInvite();

    await userEvent.click(screen.getByRole('button', { name: 'Sair e usar outra conta' }));

    await vi.waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/convite/abc'));
    expect(window.localStorage.getItem('th:log-draft:l1')).toBeNull();
  });

  test('Deve aceitar com um toque quem já está logado, e oferecer sair', async () => {
    mocks.getMe.mockResolvedValue({ email: 'joao@example.com' });
    await openInvite();

    await userEvent.click(screen.getByRole('button', { name: 'Aceitar convite' }));

    expect(mocks.replace).toHaveBeenCalledWith('/aluno');
    expect(screen.getByRole('button', { name: 'Sair e usar outra conta' })).toBeInTheDocument();
  });
});
