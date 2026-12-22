import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { ContractsPanel } from './contracts-panel';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/api/client', () => ({
  api: { GET: mocks.GET, POST: mocks.POST, PATCH: mocks.PATCH },
}));
vi.mock('sonner', () => ({ toast: { success: mocks.toast } }));

const PACK = {
  id: 'c1',
  studentId: 's1',
  type: 'pack',
  priceCents: 60000,
  lessonsPerPack: 8,
  slots: null,
  billingDay: null,
  collectionMode: 'offline',
  startsOn: '2027-01-01',
  endsOn: null,
  status: 'active',
  pauses: [{ id: 'p1', fromDate: '2099-01-01', untilDate: '2099-01-10' }],
};
const CREDITS = {
  balance: 7,
  entries: [
    { id: 'e1', reason: 'consumed', delta: -1, createdAt: '2027-01-12T12:00:00Z', expiresAt: null },
  ],
};

const card = async () => within(await screen.findByRole('group', { name: 'Pacote de aulas' }));
const renderPanel = () =>
  renderWithQuery(<ContractsPanel studentId="s1" timeZone="America/Sao_Paulo" />);

describe('Contratos do aluno', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.GET.mockImplementation((path: string) =>
      Promise.resolve(apiResult(path.endsWith('credits') ? CREDITS : [PACK])),
    );
  });

  test('Deve mostrar o contrato, o saldo e o extrato de créditos', async () => {
    renderPanel();

    expect((await card()).getByText(/por pacote de 8 aulas/)).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /Créditos de pacote: 7/ })).toBeVisible();
    expect(screen.getByText('Aula usada')).toBeInTheDocument();
  });

  test('Deve encerrar o contrato só depois de confirmar', async () => {
    mocks.PATCH.mockResolvedValue(apiResult({}));
    renderPanel();
    await userEvent.click((await card()).getByRole('button', { name: 'Encerrar contrato' }));
    expect(mocks.PATCH).not.toHaveBeenCalled();

    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Encerrar contrato' }),
    );

    expect(mocks.PATCH).toHaveBeenCalledWith('/teacher/contracts/{id}', {
      params: { path: { id: 'c1' } },
      body: { status: 'ended' },
    });
  });

  test('Deve editar o contrato enviando só o que mudou', async () => {
    mocks.PATCH.mockResolvedValue(apiResult({}));
    renderPanel();
    await userEvent.click((await card()).getByRole('button', { name: 'Editar contrato' }));
    const price = screen.getByLabelText('Valor do pacote (R$)');
    expect(price).toHaveValue('600,00');
    expect(screen.queryByLabelText('Aulas no pacote')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Início')).not.toBeInTheDocument();
    await userEvent.clear(price);
    await userEvent.type(price, '720');
    await userEvent.selectOptions(screen.getByLabelText('Forma de cobrança'), 'platform');

    await userEvent.click(screen.getByRole('button', { name: 'Salvar contrato' }));

    expect(mocks.PATCH).toHaveBeenCalledWith('/teacher/contracts/{id}', {
      params: { path: { id: 'c1' } },
      body: { priceCents: 72000, collectionMode: 'platform' },
    });
  });

  test('Não deve fechar um formulário preenchido sem perguntar', async () => {
    renderPanel();
    await userEvent.click((await card()).getByRole('button', { name: 'Editar contrato' }));
    await userEvent.type(screen.getByLabelText('Valor do pacote (R$)'), '1');

    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar preenchendo' }));
    expect(screen.getByLabelText('Valor do pacote (R$)')).toHaveValue('600,001');
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Descartar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mocks.PATCH).not.toHaveBeenCalled();
  });

  test('Deve fechar sem perguntar um formulário em que nada foi digitado', async () => {
    renderPanel();
    await userEvent.click((await card()).getByRole('button', { name: 'Editar contrato' }));

    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('Deve vender um pacote e explicar a recusa da API', async () => {
    mocks.POST.mockResolvedValue(apiResult({ code: 'PACK_ALREADY_CHARGED' }, 409));
    renderPanel();
    await userEvent.click((await card()).getByRole('button', { name: 'Vender pacote' }));

    await userEvent.click(screen.getByRole('button', { name: 'Confirmar venda' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Já existe uma cobrança');
    expect(mocks.POST).toHaveBeenCalledWith('/teacher/contracts/{id}/packs', {
      params: { path: { id: 'c1' } },
      body: { purchasedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) },
    });
  });

  test('Deve listar as pausas e pausar o contrato', async () => {
    mocks.POST.mockResolvedValue(apiResult({}, 201));
    renderPanel();
    await userEvent.click((await card()).getByRole('button', { name: 'Pausas' }));
    const pauses = within(screen.getByRole('list', { name: 'Pausas' }));
    expect(pauses.getByText('01/01/2099 a 10/01/2099')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('De'), '2099-02-01');
    await userEvent.type(screen.getByLabelText('Até'), '2099-02-07');

    await userEvent.click(screen.getByRole('button', { name: 'Pausar contrato' }));

    expect(mocks.POST).toHaveBeenCalledWith('/teacher/contracts/{id}/pauses', {
      params: { path: { id: 'c1' } },
      body: { fromDate: '2099-02-01', untilDate: '2099-02-07' },
    });
  });
});
