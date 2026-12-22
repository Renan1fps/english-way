import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { AvailabilityEditor } from './availability-editor';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), PUT: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { GET: mocks.GET, PUT: mocks.PUT } }));
vi.mock('sonner', () => ({ toast: { success: mocks.toast } }));

const save = () => userEvent.click(screen.getByRole('button', { name: 'Salvar disponibilidade' }));
const day = async (name: string) => within(await screen.findByRole('group', { name }));

describe('Disponibilidade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.GET.mockResolvedValue(
      apiResult({ windows: [{ weekday: 1, startTime: '08:00', endTime: '12:00' }] }),
    );
    mocks.PUT.mockResolvedValue(apiResult({ windows: [] }));
  });

  test('Deve enviar todos os períodos ao salvar', async () => {
    renderWithQuery(<AvailabilityEditor />);
    const tuesday = await day('Terça-feira');
    await userEvent.click(tuesday.getByRole('button', { name: /Adicionar/ }));

    await save();

    expect(mocks.PUT).toHaveBeenCalledWith('/teacher/availability', {
      body: {
        windows: [
          { weekday: 1, startTime: '08:00', endTime: '12:00' },
          { weekday: 2, startTime: '08:00', endTime: '12:00' },
        ],
      },
    });
  });

  test('Não deve salvar períodos sobrepostos', async () => {
    renderWithQuery(<AvailabilityEditor />);
    const monday = await day('Segunda-feira');
    await userEvent.click(monday.getByRole('button', { name: /Adicionar/ }));

    await save();

    expect(monday.getByRole('alert')).toHaveTextContent('sobrepõem');
    expect(mocks.PUT).not.toHaveBeenCalled();
  });
});
