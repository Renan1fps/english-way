import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { SubscriptionScreen } from './subscription-screen';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { GET: mocks.GET, POST: mocks.POST } }));

const plan = (id: string, name: string, priceCents: number, studentLimit: number | null) => ({
  id,
  name,
  priceCents,
  studentLimit,
  features: id === 'inicio' ? [] : ['charges', 'calendar', 'materials', 'csv_import'],
});

const TRIAL = {
  status: 'trialing',
  plan: null,
  trialEndsAt: '2027-01-13T12:00:00Z',
  daysLeftInTrial: 3,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  checkoutAvailable: true,
  studentLimit: null,
  features: ['charges', 'calendar', 'materials', 'csv_import'],
  plans: [
    plan('inicio', 'Início', 2990, 5),
    plan('profissional', 'Profissional', 4990, 30),
    plan('sem_limite', 'Sem limite', 8990, null),
  ],
};

const PAID = {
  ...TRIAL,
  status: 'active',
  plan: 'profissional',
  currentPeriodEnd: '2027-02-13T12:00:00Z',
};

type Props = { isBackFromPayment?: boolean };

const open = (props: Props = {}) =>
  renderWithQuery(<SubscriptionScreen timeZone="America/Sao_Paulo" {...props} />);

const planCard = async (name: string) =>
  within(await screen.findByRole('group', { name: `Plano ${name}` }));

describe('Assinatura', () => {
  const assign = vi.fn();
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('location', { assign });
    mocks.GET.mockResolvedValue(apiResult(TRIAL));
  });
  afterEach(() => vi.unstubAllGlobals());

  test.each([
    ['Início', /29,90/, 'Até 5 alunos ativos'],
    ['Profissional', /49,90/, 'Até 30 alunos ativos'],
    ['Sem limite', /89,90/, 'Alunos ilimitados'],
  ])('Deve listar o plano %s com preço e limite', async (name, price, limit) => {
    open();

    const card = await planCard(name);

    expect(card.getByText(price)).toBeInTheDocument();
    expect(card.getByText(limit)).toBeInTheDocument();
  });

  test('Deve mostrar o teste e levar ao pagamento do plano escolhido', async () => {
    mocks.POST.mockResolvedValue(apiResult({ checkoutUrl: 'https://pay.example/go' }, 201));
    open();
    expect(await screen.findByText(/Faltam 3 dias de teste, até 13\/01\/2027/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Assinar Início' }));

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('https://pay.example/go'));
    expect(mocks.POST).toHaveBeenCalledWith('/teacher/subscription/checkout', {
      body: { planId: 'inicio' },
    });
  });

  test('Deve explicar quando o provedor de pagamento não responde', async () => {
    mocks.POST.mockResolvedValue(apiResult({ code: 'PAYMENT_PROVIDER_UNAVAILABLE' }, 502));
    open();

    await userEvent.click(await screen.findByRole('button', { name: 'Assinar Início' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Nada foi cobrado');
  });

  test('Não deve oferecer o pagamento enquanto não há como recebê-lo', async () => {
    mocks.GET.mockResolvedValue(apiResult({ ...TRIAL, checkoutAvailable: false }));
    open();

    expect(await screen.findByText('O pagamento ainda não está disponível.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Assinar/ })).not.toBeInTheDocument();
  });

  test('Não deve mandar assinar quem não tem como pagar', async () => {
    const canceled = { ...TRIAL, status: 'canceled', checkoutAvailable: false };
    mocks.GET.mockResolvedValue(apiResult(canceled));
    open();

    expect(await screen.findByText('Sua conta está somente para leitura.')).toBeInTheDocument();
    expect(screen.queryByText(/Assine um plano/)).not.toBeInTheDocument();
  });

  test('Deve marcar o plano atual e oferecer a troca pelos outros', async () => {
    mocks.GET.mockResolvedValue(apiResult(PAID));
    open();

    expect((await planCard('Profissional')).getByText('Seu plano')).toBeInTheDocument();
    expect((await planCard('Profissional')).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trocar para Sem limite' })).toBeInTheDocument();
    expect(screen.getByText(/substitui o atual/)).toBeInTheDocument();
  });

  test('Deve cancelar só depois de confirmar e mostrar até quando vale', async () => {
    mocks.GET.mockResolvedValue(apiResult(PAID));
    mocks.POST.mockResolvedValue(apiResult({ ...PAID, cancelAtPeriodEnd: true }, 201));
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar assinatura' }));
    expect(mocks.POST).not.toHaveBeenCalled();

    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar assinatura' }),
    );

    expect(await screen.findByText('Cancelamento agendado')).toBeInTheDocument();
    expect(screen.getByText(/pode usar até 13\/02\/2027/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Assinar Profissional' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Trocar/ })).not.toBeInTheDocument();
  });

  test('Deve avisar quem voltou do pagamento', async () => {
    open({ isBackFromPayment: true });

    expect(await screen.findByRole('status')).toHaveTextContent('pagamento for confirmado');
  });
});
