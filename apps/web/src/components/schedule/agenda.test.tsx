import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Lesson } from '@/lib/lessons';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { Agenda } from './agenda';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { GET: mocks.GET, POST: mocks.POST } }));
vi.mock('sonner', () => ({
  toast: { success: mocks.toast, warning: mocks.toast, error: mocks.toast },
}));

const lesson = (changes: Partial<Lesson>): Lesson => ({
  id: 'l1',
  studentId: 's1',
  studentName: 'Ana',
  contractId: null,
  startsAt: '2027-01-13T21:00:00Z',
  durationMin: 60,
  status: 'scheduled',
  isMakeup: false,
  meetingUrl: null,
  ...changes,
});

const WEEK = [
  lesson({ meetingUrl: 'https://meet.example/ana' }),
  lesson({ id: 'l2', studentName: 'Bruno', startsAt: '2027-01-15T12:00:00Z', isMakeup: true }),
];
const PENDING = [lesson({ id: 'l0', studentName: 'Carla', startsAt: '2027-01-12T12:00:00Z' })];

function answer() {
  mocks.GET.mockImplementation((path: string) =>
    Promise.resolve(apiResult(path.endsWith('pending-confirmation') ? PENDING : WEEK)),
  );
}

const renderAgenda = () => renderWithQuery(<Agenda timeZone="America/Sao_Paulo" />);
const pending = () => screen.findByRole('listitem', { name: 'Carla' });

describe('Agenda', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Wednesday, 13 January 2027, 09:00 in São Paulo.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-13T12:00:00Z') });
    answer();
  });
  afterEach(() => vi.useRealTimers());

  test('Deve mostrar a próxima aula e a semana nos horários do professor', async () => {
    renderAgenda();

    const next = within(await screen.findByRole('region', { name: 'Próxima aula' }));
    expect(next.getByText('18:00')).toBeInTheDocument();
    expect(next.getByRole('link', { name: 'Abrir reunião' })).toHaveAttribute(
      'href',
      'https://meet.example/ana',
    );
    const friday = within(screen.getByRole('region', { name: /sex\., 15/ }));
    expect(friday.getByText('09:00')).toBeInTheDocument();
    expect(friday.getByText('Reposição')).toBeInTheDocument();
    expect(friday.getByRole('link', { name: /Bruno/ })).toHaveAttribute(
      'href',
      '/app/aulas/l2?dia=2027-01-15',
    );
    expect(mocks.GET).toHaveBeenCalledWith('/teacher/lessons', {
      params: { query: { from: '2027-01-11', to: '2027-01-17' } },
    });
  });

  test('Deve trocar de semana', async () => {
    renderAgenda();

    await userEvent.click(screen.getByRole('button', { name: 'Próxima semana' }));

    expect(mocks.GET).toHaveBeenCalledWith('/teacher/lessons', {
      params: { query: { from: '2027-01-18', to: '2027-01-24' } },
    });
    expect(window.location.search).toBe('?semana=2027-01-18');
  });

  test('Deve confirmar na hora e avisar quando faltam créditos', async () => {
    mocks.POST.mockImplementation(() => {
      // The list the API gives after the change.
      mocks.GET.mockImplementation(() => Promise.resolve(apiResult([])));
      return Promise.resolve(apiResult({ lesson: PENDING[0], warnings: ['NO_CREDITS'] }));
    });
    renderAgenda();

    await userEvent.click(within(await pending()).getByRole('button', { name: 'Concluída' }));

    expect(mocks.POST).toHaveBeenCalledWith('/teacher/lessons/{id}/complete', {
      params: { path: { id: 'l0' } },
    });
    expect(screen.queryByRole('listitem', { name: 'Carla' })).not.toBeInTheDocument();
    await vi.waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(expect.stringContaining('não tem créditos')),
    );
  });

  test('Não deve registrar a falta sem confirmação', async () => {
    renderAgenda();

    await userEvent.click(within(await pending()).getByRole('button', { name: 'Faltou' }));
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }));

    expect(mocks.POST).not.toHaveBeenCalled();
    expect(await pending()).toBeInTheDocument();
  });

  test('Deve devolver a aula à lista quando a API recusa', async () => {
    let refuse = () => {};
    mocks.POST.mockReturnValue(
      new Promise((resolve) => {
        refuse = () => resolve(apiResult({ code: 'LESSON_NOT_SCHEDULED' }, 409));
      }),
    );
    renderAgenda();

    await userEvent.click(within(await pending()).getByRole('button', { name: 'Faltou' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar falta' }));
    expect(screen.queryByRole('listitem', { name: 'Carla' })).not.toBeInTheDocument();
    refuse();

    expect(await pending()).toBeInTheDocument();
    expect(mocks.toast).toHaveBeenCalledWith(expect.stringContaining('já foi concluída'));
  });
});
