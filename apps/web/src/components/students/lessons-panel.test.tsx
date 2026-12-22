import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { LessonsPanel } from './lessons-panel';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn(), DELETE: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/api/client', () => ({
  api: { GET: mocks.GET, POST: mocks.POST, DELETE: mocks.DELETE },
}));
vi.mock('sonner', () => ({ toast: { success: mocks.toast } }));

const TIMELINE = {
  nextCursor: null,
  items: [
    {
      lessonId: 'l1',
      startsAt: '2027-01-13T21:00:00Z',
      durationMin: 60,
      status: 'completed',
      isMakeup: false,
      log: { topic: 'Travel', homework: 'Unit 3', vocabularyCount: 2, errorCount: 1 },
    },
  ],
};

test('Deve mostrar a linha do tempo com o resumo e conceder uma reposição', async () => {
  mocks.GET.mockImplementation((path: string) =>
    Promise.resolve(apiResult(path.endsWith('timeline') ? TIMELINE : [])),
  );
  mocks.POST.mockResolvedValue(apiResult({}, 201));
  renderWithQuery(<LessonsPanel studentId="s1" timeZone="America/Sao_Paulo" />);

  const list = within(await screen.findByRole('list', { name: 'Aulas' }));
  expect(list.getByText('Travel · 2 no vocabulário · 1 erro')).toBeInTheDocument();
  expect(list.getByText('Lição: Unit 3')).toBeInTheDocument();
  await userEvent.clear(screen.getByLabelText('Vale até'));
  await userEvent.type(screen.getByLabelText('Vale até'), '2099-03-10');
  await userEvent.click(screen.getByRole('button', { name: 'Conceder reposição' }));

  expect(mocks.POST).toHaveBeenCalledWith('/teacher/students/{id}/makeups', {
    params: { path: { id: 's1' } },
    body: { expiresAt: '2099-03-11T02:59:00.000Z' },
  });
});

test('Deve remover uma reposição concedida por engano, depois de confirmar', async () => {
  const makeup = { id: 'm1', expiresAt: '2099-03-01T02:59:00Z', sourceLessonStartsAt: null };
  mocks.GET.mockImplementation((path: string) =>
    Promise.resolve(apiResult(path.endsWith('timeline') ? TIMELINE : [makeup])),
  );
  mocks.DELETE.mockResolvedValue(apiResult(undefined, 204));
  renderWithQuery(<LessonsPanel studentId="s1" timeZone="America/Sao_Paulo" />);
  await userEvent.click(await screen.findByRole('button', { name: 'Remover' }));
  expect(mocks.DELETE).not.toHaveBeenCalled();

  await userEvent.click(screen.getByRole('button', { name: 'Remover reposição' }));

  expect(mocks.DELETE).toHaveBeenCalledWith('/teacher/makeups/{id}', {
    params: { path: { id: 'm1' } },
  });
});
