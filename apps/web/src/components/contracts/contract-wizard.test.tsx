import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { ContractWizard } from './contract-wizard';

const mocks = vi.hoisted(() => ({ POST: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { POST: mocks.POST } }));
vi.mock('sonner', () => ({ toast: { success: mocks.toast } }));

const next = () => userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

describe('Novo contrato', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.POST.mockResolvedValue(apiResult({ id: 'c1' }, 201));
  });

  test('Deve criar um pacote passo a passo, sem pedir vencimento', async () => {
    renderWithQuery(<ContractWizard studentId="s1" startsOn="2027-02-01" onCreated={vi.fn()} />);
    await userEvent.click(screen.getByRole('radio', { name: /Pacote de aulas/ }));
    await next();
    await userEvent.type(screen.getByLabelText('Valor do pacote (R$)'), '600');
    await next();
    expect(screen.getByText('Informe de 1 a 500 aulas.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Aulas no pacote'), '8');
    await next();
    await userEvent.click(screen.getByRole('button', { name: 'Remover horário 1' }));
    await next();
    expect(screen.queryByLabelText('Dia de vencimento')).not.toBeInTheDocument();
    expect(screen.getByText('Passo 4 de 5')).toBeInTheDocument();
    await next();
    expect(screen.getByText(/por pacote de 8 aulas/)).toBeInTheDocument();
    expect(mocks.POST).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Criar contrato' }));

    expect(mocks.POST).toHaveBeenCalledWith('/teacher/students/{id}/contracts', {
      params: { path: { id: 's1' } },
      body: expect.objectContaining({ type: 'pack', priceCents: 60000, lessonsPerPack: 8 }),
    });
  });

  test('Não deve passar dos horários de uma mensalidade sem horário', async () => {
    renderWithQuery(<ContractWizard studentId="s1" startsOn="2027-02-01" onCreated={vi.fn()} />);
    await next();
    await userEvent.type(screen.getByLabelText('Valor por mês (R$)'), '400');
    await next();

    await next();

    expect(screen.getByRole('alert')).toHaveTextContent('Preencha o horário');
    expect(screen.getByRole('heading', { name: 'Horários fixos' })).toBeInTheDocument();
  });

  test('Deve explicar quando o aluno já tem uma mensalidade', async () => {
    mocks.POST.mockResolvedValue(apiResult({ code: 'MONTHLY_CONTRACT_EXISTS' }, 409));
    renderWithQuery(<ContractWizard studentId="s1" startsOn="2027-02-01" onCreated={vi.fn()} />);
    await next();
    await userEvent.type(screen.getByLabelText('Valor por mês (R$)'), '400');
    await next();
    await userEvent.type(screen.getByLabelText('Início', { selector: 'input' }), '18:00');
    await next();
    await next();
    await next();

    await userEvent.click(screen.getByRole('button', { name: 'Criar contrato' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('contrato mensal ativo');
  });
});
