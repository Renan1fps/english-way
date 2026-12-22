import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import SignInPage from '@/app/(public)/entrar/page';
import { LoginForm } from './login-form';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn(), replace: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { GET: mocks.GET, POST: mocks.POST } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mocks.replace }) }));

async function submit(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('E-mail'), email);
  await user.type(screen.getByLabelText('Senha'), password);
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
}

describe('Formulário de entrada', () => {
  beforeEach(() => vi.resetAllMocks());

  test.each([
    ['INVALID_CREDENTIALS', 401, 'E-mail ou senha incorretos.'],
    ['RATE_LIMITED', 429, 'Muitas tentativas seguidas. Aguarde um pouco e tente de novo.'],
    ['SOMETHING_NEW', 500, 'Não foi possível concluir. Tente de novo em instantes.'],
  ])('Não deve entrar e deve traduzir o erro %s', async (code, status, message) => {
    mocks.POST.mockResolvedValue(apiResult({ code }, status));
    render(<LoginForm />);

    await submit('ana@example.com', 'senha-errada');

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  test.each([
    ['/aluno/s1/pagamentos', '/aluno/s1/pagamentos'],
    ['//outro.test/x', '/app'],
    ['https://outro.test', '/app'],
    ['/\\outro.test', '/app'],
  ])('Deve voltar ao destino %s só quando ele é do aplicativo', async (next, path) => {
    mocks.POST.mockResolvedValue(apiResult(undefined, 204));
    mocks.GET.mockResolvedValue(apiResult({ teacher: { id: 't' }, enrollments: [] }));
    render(<LoginForm next={next} />);

    await submit('ana@example.com', 'senha-segura');

    await vi.waitFor(() => expect(mocks.replace).toHaveBeenCalledWith(path));
  });

  test('Deve levar o destino à entrada com Google', () => {
    render(<LoginForm next="/aluno/s1" />);

    expect(screen.getByRole('link', { name: 'Entrar com Google' })).toHaveAttribute(
      'href',
      '/api/v1/auth/google?next=%2Faluno%2Fs1',
    );
  });

  test('Não deve oferecer conta de professor a quem ia para a área do aluno', async () => {
    render(await SignInPage({ searchParams: Promise.resolve({ next: '/aluno/s1/aulas' }) }));

    expect(
      screen.queryByRole('link', { name: 'Criar conta de professor' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Peça o link de convite/)).toBeInTheDocument();
    expect(screen.getByText('Entre na sua conta para continuar.')).toBeInTheDocument();
  });

  test('Deve traduzir o erro que o login com Google põe no endereço', () => {
    render(<LoginForm errorCode="GOOGLE_CANCELLED" />);

    expect(screen.getByRole('alert')).toHaveTextContent('A entrada com Google foi cancelada.');
  });

  test('Não deve chamar a API com campos inválidos', async () => {
    render(<LoginForm />);

    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Digite um e-mail válido.')).toBeInTheDocument();
    expect(mocks.POST).not.toHaveBeenCalled();
  });

  test.each([
    [{ teacher: { id: 't' }, enrollments: [] }, '/app'],
    [{ teacher: null, enrollments: [{ studentId: 'a' }] }, '/aluno'],
    [{ teacher: null, enrollments: [{ studentId: 'a' }, { studentId: 'b' }] }, '/aluno'],
  ])('Deve levar cada conta para a sua área (%#)', async (me, path) => {
    mocks.POST.mockResolvedValue(apiResult(undefined, 204));
    mocks.GET.mockResolvedValue(apiResult(me));
    render(<LoginForm />);

    await submit('ana@example.com', 'senha-segura');

    await vi.waitFor(() => expect(mocks.replace).toHaveBeenCalledWith(path));
  });
});
