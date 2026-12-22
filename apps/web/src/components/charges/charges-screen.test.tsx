import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { today } from '@/lib/time';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { ChargesScreen } from './charges-screen';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { GET: mocks.GET, POST: mocks.POST } }));

const ZONE = 'America/Sao_Paulo';
const CHARGE = {
  id: 'c1',
  studentId: 's1',
  studentName: 'Marina Alves',
  description: 'Aula extra',
  amountCents: 125000,
  dueOn: '2027-01-10',
  status: 'overdue',
  paidAt: null,
  paymentUrl: 'https://pay.example/c1',
  gatewayError: null,
};
const LIST = {
  charges: [CHARGE],
  totals: { pendingCents: 0, overdueCents: 125000, paidThisMonthCents: 5000 },
};

const open = () => renderWithQuery(<ChargesScreen timeZone={ZONE} />);
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));

describe('Cobranças', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.GET.mockImplementation((path: string) =>
      Promise.resolve(
        apiResult(path === '/teacher/charges' ? LIST : [{ id: 's1', name: 'Marina Alves' }]),
      ),
    );
    mocks.POST.mockResolvedValue(apiResult(CHARGE, 201));
  });

  test('Deve mostrar os totais e a cobrança atrasada com palavra e ações', async () => {
    open();

    const row = within(await screen.findByRole('list', { name: 'Pendentes' }));

    expect(screen.getByText('Recebido no mês').nextSibling).toHaveTextContent('50,00');
    expect(row.getByText('Atrasada')).toBeInTheDocument();
    expect(row.getByText('Vencimento em 10/01/2027')).toBeInTheDocument();
    expect(row.getByRole('button', { name: 'Copiar link' })).toBeInTheDocument();
    expect(row.getByRole('button', { name: 'Enviar no WhatsApp' })).toBeInTheDocument();
  });

  test('Deve filtrar pela situação e pelo aluno', async () => {
    open();
    await screen.findByRole('option', { name: 'Marina Alves' });

    await userEvent.selectOptions(screen.getByLabelText('Aluno'), 's1');
    await userEvent.click(screen.getByRole('tab', { name: 'Pagas' }));

    expect(mocks.GET).toHaveBeenLastCalledWith('/teacher/charges', {
      params: { query: { status: 'paid', studentId: 's1' } },
    });
  });

  test.each([
    ['hoje, sem data para a API registrar o momento', today(ZONE), undefined],
    ['em um dia passado, ao meio-dia do professor', '2026-01-05', '2026-01-05T15:00:00.000Z'],
  ])('Deve marcar como pago %s', async (_case, day, paidAt) => {
    open();
    await screen.findByRole('list', { name: 'Pendentes' });
    await click('Marcar como pago');
    const date = screen.getByLabelText('Data do pagamento');
    expect(date).toHaveValue(today(ZONE));
    await userEvent.clear(date);
    await userEvent.type(date, day);

    await click('Confirmar pagamento');

    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mocks.POST).toHaveBeenCalledWith('/teacher/charges/{id}/mark-paid', {
      params: { path: { id: 'c1' } },
      body: { paidAt },
    });
  });

  test('Deve cancelar só depois de confirmar', async () => {
    open();
    await screen.findByRole('list', { name: 'Pendentes' });

    await click('Cancelar cobrança');
    expect(mocks.POST).not.toHaveBeenCalled();
    await click('Cancelar esta cobrança');

    expect(mocks.POST).toHaveBeenCalledWith('/teacher/charges/{id}/cancel', {
      params: { path: { id: 'c1' } },
    });
  });

  test('Deve criar a cobrança avulsa com o valor digitado em centavos', async () => {
    open();
    await click('Nova cobrança');
    const sheet = within(screen.getByRole('dialog'));
    await sheet.findByRole('option', { name: 'Marina Alves' });
    await userEvent.selectOptions(sheet.getByLabelText('Aluno'), 's1');
    await userEvent.type(sheet.getByLabelText('Valor (R$)'), '125000');
    await userEvent.type(sheet.getByLabelText('Descrição'), 'Material');
    expect(sheet.getByLabelText('Valor (R$)')).toHaveValue('1.250,00');

    await click('Criar cobrança');

    await vi.waitFor(() => expect(mocks.POST).toHaveBeenCalled());
    expect(mocks.POST.mock.calls[0]![1].body).toMatchObject({
      studentId: 's1',
      amountCents: 125000,
      description: 'Material',
      collectionMode: 'offline',
    });
  });

  test('Deve oferecer a forma de cobrança com a conta de pagamentos ativa', async () => {
    mocks.GET.mockImplementation((path: string) => {
      if (path === '/teacher/payments/account') {
        return Promise.resolve(apiResult({ status: 'active', platformPaymentsEnabled: true }));
      }
      return Promise.resolve(
        apiResult(path === '/teacher/charges' ? LIST : [{ id: 's1', name: 'Marina Alves' }]),
      );
    });
    open();
    await click('Nova cobrança');
    const sheet = within(screen.getByRole('dialog'));
    await sheet.findByRole('option', { name: 'Marina Alves' });
    await userEvent.selectOptions(sheet.getByLabelText('Aluno'), 's1');
    await userEvent.type(sheet.getByLabelText('Valor (R$)'), '5000');
    await userEvent.type(sheet.getByLabelText('Descrição'), 'Material');
    await userEvent.selectOptions(await sheet.findByLabelText('Forma de cobrança'), 'platform');

    await click('Criar cobrança');

    await vi.waitFor(() => expect(mocks.POST).toHaveBeenCalled());
    expect(mocks.POST.mock.calls[0]![1].body).toMatchObject({ collectionMode: 'platform' });
  });

  test.each([
    ['sem conta', apiResult({ code: 'NOT_FOUND' }, 404)],
    ['com os pagamentos desligados', apiResult({ status: 'active' })],
  ])('Não deve oferecer a forma de cobrança %s', async (_case, account) => {
    mocks.GET.mockImplementation((path: string) => {
      if (path === '/teacher/payments/account') return Promise.resolve(account);
      return Promise.resolve(apiResult(path === '/teacher/charges' ? LIST : []));
    });
    open();

    await click('Nova cobrança');

    expect(screen.queryByLabelText('Forma de cobrança')).not.toBeInTheDocument();
  });

  test('Não deve criar uma cobrança sem valor', async () => {
    open();
    await click('Nova cobrança');

    await click('Criar cobrança');

    expect(await screen.findByText(/Informe um valor/)).toBeInTheDocument();
    expect(mocks.POST).not.toHaveBeenCalled();
  });
});
