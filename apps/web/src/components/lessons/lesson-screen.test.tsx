import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { LessonScreen } from './lesson-screen';

const mocks = vi.hoisted(() => ({ GET: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { GET: mocks.GET } }));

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
