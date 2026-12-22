import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { SubscriptionScreen } from './subscription-screen';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { GET: mocks.GET, POST: mocks.POST } }));

const TRIAL = {
  status: 'trialing',
  plan: null,
  trialEndsAt: '2027-01-13T12:00:00Z',
  daysLeftInTrial: 3,
  currentPeriodEnd: null,
  checkoutAvailable: true,
  plans: [{ id: 'mensal', priceCents: 4990, interval: 'month' }],
};

const open = () => renderWithQuery(<SubscriptionScreen timeZone="America/Sao_Paulo" />);

describe('Assinatura', () => {
  const assign = vi.fn();
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('location', { assign });
    mocks.GET.mockResolvedValue(apiResult(TRIAL));
  });
  afterEach(() => vi.unstubAllGlobals());

  test('Deve mostrar o teste e levar ao pagamento do plano escolhido', async () => {
    mocks.POST.mockResolvedValue(apiResult({ checkoutUrl: 'https://pay.example/go' }, 201));
    open();
    expect(await screen.findByText(/Faltam 3 dias de teste, até 13\/01\/2027/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Assinar plano' }));

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('https://pay.example/go'));
    expect(mocks.POST).toHaveBeenCalledWith('/teacher/subscription/checkout', {
      body: { planId: 'mensal' },
    });
  });

  test('Deve desativar o botão enquanto não há como receber o pagamento', async () => {
    mocks.GET.mockResolvedValue(apiResult({ ...TRIAL, checkoutAvailable: false }));
    open();

    const button = await screen.findByRole('button', { name: 'Pagamento ainda indisponível' });

    expect(button).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Assinar plano' })).not.toBeInTheDocument();
  });

  test('Não deve mandar assinar quem não tem como pagar', async () => {
    const canceled = { ...TRIAL, status: 'canceled', checkoutAvailable: false };
    mocks.GET.mockResolvedValue(apiResult(canceled));
    open();

    expect(await screen.findByText('Sua conta está somente para leitura.')).toBeInTheDocument();
    expect(screen.queryByText(/Assine um plano/)).not.toBeInTheDocument();
  });

  test('Não deve oferecer o pagamento a quem já assina', async () => {
    mocks.GET.mockResolvedValue(apiResult({ ...TRIAL, status: 'active', plan: 'mensal' }));
    open();

    expect(await screen.findByText('Ativa')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Assinar plano' })).not.toBeInTheDocument();
  });
});
