import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { LessonScreen } from './lesson-screen';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({
  API_BASE_PATH: '/api/v1',
  api: { GET: mocks.GET, POST: mocks.POST },
}));

const lesson = (change: object) => ({
  id: 'l1',
  studentId: 's1',
  studentName: 'Marina Alves',
  startsAt: '2099-01-10T13:00:00Z',
  durationMin: 60,
  status: 'scheduled',
  isMakeup: false,
  meetingUrl: null,
  ...change,
});

function open(found: object, log: object | null) {
  mocks.GET.mockImplementation((path: string) => {
    if (path === '/teacher/lessons') return Promise.resolve(apiResult([found]));
    if (path !== '/teacher/lessons/{id}/log') return Promise.resolve(apiResult([]));
    return Promise.resolve(log ? apiResult(log) : apiResult({ code: 'LESSON_LOG_NOT_FOUND' }, 404));
  });
  renderWithQuery(<LessonScreen id="l1" day="2099-01-10" timeZone="America/Sao_Paulo" />);
}

const shareButtons = () =>
  screen.queryAllByRole('button', { name: /WhatsApp/ }).map((button) => button.textContent);

describe('Compartilhar a aula', () => {
  beforeEach(() => vi.resetAllMocks());

  test('Deve oferecer lembrete e confirmação de uma reposição marcada', async () => {
    open(lesson({ isMakeup: true }), null);
    await screen.findByRole('heading', { name: 'Marina Alves' });

    expect(shareButtons()).toEqual([
      'Enviar lembrete no WhatsApp',
      'Confirmar reposição no WhatsApp',
    ]);
  });

  test('Deve oferecer o resumo de uma aula registrada', async () => {
    open(lesson({ startsAt: '2020-01-10T13:00:00Z', status: 'completed' }), { topic: 'Viagens' });

    await screen.findByRole('button', { name: 'Enviar resumo no WhatsApp' });

    expect(shareButtons()).toEqual(['Enviar resumo no WhatsApp']);
  });
});

describe('Aula do professor', () => {
  beforeEach(() => vi.resetAllMocks());

  test('Deve mostrar os materiais da aula e permitir anexar outro', async () => {
    mocks.GET.mockImplementation((path: string) => {
      if (path === '/teacher/lessons') return Promise.resolve(apiResult([lesson({})]));
      const material = {
        id: 'm1',
        kind: 'link',
        title: 'Vídeo',
        createdAt: '2027-01-10T12:00:00Z',
      };
      return Promise.resolve(apiResult(path === '/teacher/materials' ? [material] : []));
    });
    renderWithQuery(<LessonScreen id="l1" day="2099-01-10" timeZone="America/Sao_Paulo" />);

    expect(await screen.findByText('Vídeo')).toBeInTheDocument();
    expect(mocks.GET).toHaveBeenCalledWith('/teacher/materials', {
      params: { query: { studentId: 's1', lessonId: 'l1' } },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar link' }));
    await userEvent.type(screen.getByLabelText('Título'), 'Artigo');
    await userEvent.type(screen.getByLabelText('Link'), 'https://example.com/a');
    expect(screen.queryByLabelText('Aula (opcional)')).not.toBeInTheDocument();
    mocks.POST.mockResolvedValue(apiResult({}, 201));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar link' }));

    expect(mocks.POST).toHaveBeenCalledWith('/teacher/materials', {
      body: {
        kind: 'link',
        title: 'Artigo',
        studentId: 's1',
        lessonId: 'l1',
        url: 'https://example.com/a',
      },
    });
  });

  test('Deve confirmar antes de marcar a falta', async () => {
    open(lesson({ startsAt: '2020-01-10T13:00:00Z' }), null);
    await userEvent.click(await screen.findByRole('button', { name: 'Marcar falta' }));
    expect(mocks.POST).not.toHaveBeenCalled();
    mocks.POST.mockResolvedValue(apiResult({ warnings: [] }));

    await userEvent.click(screen.getByRole('button', { name: 'Confirmar falta' }));

    expect(mocks.POST).toHaveBeenCalledWith('/teacher/lessons/{id}/no-show', {
      params: { path: { id: 'l1' } },
    });
  });
});
