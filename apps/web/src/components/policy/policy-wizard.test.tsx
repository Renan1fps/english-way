import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { PRESETS } from '@/lib/policy';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { PolicyWizard } from './policy-wizard';

const mocks = vi.hoisted(() => ({ PUT: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { PUT: mocks.PUT } }));

const INITIAL = { ...PRESETS[0]!.policy, isConfigured: false, explanations: [] };

const next = () => userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
const heading = () => screen.getByRole('heading', { level: 2 });

describe('Assistente de política', () => {
  beforeEach(() => vi.resetAllMocks());

  test('Deve avançar e voltar entre os passos, com o foco no título', async () => {
    renderWithQuery(<PolicyWizard initial={INITIAL} />);

    await next();

    expect(heading()).toHaveTextContent('Cancelamento');
    expect(heading()).toHaveFocus();
    expect(screen.getByText('Passo 2 de 5')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(heading()).toHaveTextContent('Comece por um modelo');
  });

  test('Deve preencher os valores com o modelo escolhido e salvá-los', async () => {
    mocks.PUT.mockResolvedValue(apiResult({ explanations: ['Explicação da API.'] }));
    renderWithQuery(<PolicyWizard initial={INITIAL} />);

    await userEvent.click(screen.getByRole('button', { name: /Flexível/ }));
    await next();
    expect(screen.getByLabelText('Antecedência para cancelar')).toHaveDisplayValue('12h antes');
    await next();
    await next();
    await next();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar política' }));

    expect(mocks.PUT).toHaveBeenCalledWith('/teacher/policy', { body: PRESETS[1]!.policy });
    expect(await screen.findByText('Explicação da API.')).toBeInTheDocument();
  });

  test('Deve mudar a frase quando um valor é trocado', async () => {
    renderWithQuery(<PolicyWizard initial={INITIAL} />);
    await next();
    await next();

    await userEvent.selectOptions(screen.getByLabelText('Reposições por mês'), 'Nenhuma');

    expect(screen.getByText('não geram reposição')).toBeInTheDocument();
  });
});
