import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { PRESETS } from '@/lib/policy';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { PolicyOverride } from './policy-override';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), PUT: vi.fn(), DELETE: vi.fn() }));
vi.mock('@/lib/api/client', () => ({
  api: { GET: mocks.GET, PUT: mocks.PUT, DELETE: mocks.DELETE },
}));

const DEFAULTS = PRESETS[0]!.policy;

function answer(override: object | null) {
  mocks.GET.mockImplementation((path: string) =>
    Promise.resolve(
      apiResult(
        path === '/teacher/policy'
          ? DEFAULTS
          : { override, effective: { ...DEFAULTS, ...override }, explanations: [] },
      ),
    ),
  );
  mocks.PUT.mockResolvedValue(apiResult({}));
  mocks.DELETE.mockResolvedValue(apiResult(undefined, 204));
}

const group = async (name: string) => within(await screen.findByRole('group', { name }));
const save = () =>
  userEvent.click(screen.getByRole('button', { name: 'Salvar política do aluno' }));

describe('Política do aluno', () => {
  beforeEach(() => vi.resetAllMocks());

  test('Deve mostrar o padrão e só oferecer o valor quando "usar padrão" é desmarcado', async () => {
    answer(null);
    renderWithQuery(<PolicyOverride studentId="s1" />);
    const notice = await group('Antecedência para cancelar');

    expect(notice.getByText('Padrão: 24h antes')).toBeInTheDocument();
    expect(notice.queryByRole('combobox')).not.toBeInTheDocument();

    await userEvent.click(notice.getByRole('checkbox', { name: 'Usar padrão' }));

    expect(notice.getByRole('combobox')).toHaveDisplayValue('24h antes');
  });

  test('Deve enviar todos os campos que continuam diferentes do padrão', async () => {
    answer({ makeupsPerMonth: 3 });
    renderWithQuery(<PolicyOverride studentId="s1" />);
    const notice = await group('Antecedência para cancelar');
    await userEvent.click(notice.getByRole('checkbox'));
    await userEvent.selectOptions(notice.getByRole('combobox'), '48h antes');

    await save();

    expect(mocks.PUT).toHaveBeenCalledWith('/teacher/students/{id}/policy', {
      params: { path: { id: 's1' } },
      body: { makeupsPerMonth: 3, cancellationNoticeHours: 48 },
    });
  });

  test('Deve remover a exceção quando tudo volta ao padrão', async () => {
    answer({ packCreditExpiryDays: null });
    renderWithQuery(<PolicyOverride studentId="s1" />);
    const pack = await group('Validade dos créditos de pacote');
    expect(pack.getByRole('combobox')).toHaveDisplayValue('Não expiram');

    await userEvent.click(pack.getByRole('checkbox'));
    await save();

    expect(mocks.DELETE).toHaveBeenCalled();
    expect(mocks.PUT).not.toHaveBeenCalled();
  });
});
