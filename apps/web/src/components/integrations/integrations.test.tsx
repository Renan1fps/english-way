import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { CalendarScreen } from './calendar-screen';
import { PaymentAccountScreen } from './payment-account-screen';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn() }));
vi.mock('@/lib/api/client', () => ({
  api: { GET: mocks.GET, POST: mocks.POST, PATCH: mocks.PATCH },
  API_BASE_PATH: '/api/v1',
}));

beforeEach(() => vi.resetAllMocks());

describe('Conta de pagamentos', () => {
  test('Deve criar a conta e mostrar o link para concluir o cadastro', async () => {
    mocks.GET.mockResolvedValue(apiResult({ code: 'NOT_FOUND' }, 404));
    const account = {
      gateway: 'provider',
      available: true,
      status: 'pending',
      platformPaymentsEnabled: false,
      onboardingUrl: 'https://provider.example/onboarding',
    };
    mocks.POST.mockResolvedValue(apiResult(account, 201));
    renderWithQuery(<PaymentAccountScreen />);
    await userEvent.type(await screen.findByLabelText('Seu CPF'), '529.982.247-25');

    await userEvent.click(screen.getByRole('button', { name: 'Ativar pagamentos' }));

    expect(await screen.findByRole('link', { name: 'Concluir cadastro' })).toHaveAttribute(
      'href',
      account.onboardingUrl,
    );
    expect(mocks.POST).toHaveBeenCalledWith('/teacher/payments/account', {
      body: { taxId: '529.982.247-25' },
    });
  });

  test('Não deve pedir o CPF enquanto os pagamentos estão indisponíveis', async () => {
    mocks.GET.mockResolvedValue(
      apiResult({
        gateway: 'fake',
        available: false,
        status: null,
        platformPaymentsEnabled: false,
        onboardingUrl: null,
      }),
    );
    renderWithQuery(<PaymentAccountScreen />);

    expect(await screen.findByText('Pagamento ainda indisponível')).toBeInTheDocument();
    expect(screen.queryByLabelText('Seu CPF')).not.toBeInTheDocument();
    expect(screen.queryByText(/paga pelo link/)).not.toBeInTheDocument();
  });
});

describe('Google Agenda', () => {
  test('Deve oferecer a conexão e explicar quando ela falhou', async () => {
    mocks.GET.mockResolvedValue(
      apiResult({ connected: false, status: null, createMeetLinks: false }),
    );
    renderWithQuery(<CalendarScreen outcome="erro" />);

    expect(await screen.findByRole('link', { name: 'Conectar Google Agenda' })).toHaveAttribute(
      'href',
      '/api/v1/teacher/calendar/connect',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível conectar');
  });

  test('Deve avisar a conexão interrompida e ligar o link do Meet', async () => {
    const broken = { connected: true, status: 'broken', createMeetLinks: false };
    mocks.GET.mockResolvedValue(apiResult(broken));
    mocks.PATCH.mockResolvedValue(apiResult({ ...broken, createMeetLinks: true }));
    renderWithQuery(<CalendarScreen />);
    expect(await screen.findByRole('link', { name: 'Conectar de novo' })).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Criar link do Google Meet nas aulas'));

    expect(mocks.PATCH).toHaveBeenCalledWith('/teacher/calendar', {
      body: { createMeetLinks: true },
    });
    await vi.waitFor(() => expect(screen.getByRole('checkbox')).toBeChecked());
  });

  test('Deve deixar só desconectar quando o plano não inclui o Google Agenda', async () => {
    const connected = { connected: true, status: 'active', createMeetLinks: false };
    mocks.GET.mockImplementation((path: string) =>
      Promise.resolve(
        apiResult(
          path === '/teacher/subscription' ? { status: 'active', features: [] } : connected,
        ),
      ),
    );
    renderWithQuery(<CalendarScreen />);

    expect(await screen.findByRole('note')).toHaveTextContent('não inclui o Google Agenda');
    expect(screen.getByRole('button', { name: 'Desconectar' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});
