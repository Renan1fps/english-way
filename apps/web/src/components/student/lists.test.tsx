import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { LessonTabs } from './lesson-tabs';
import { VocabularyList } from './vocabulary-list';

const mocks = vi.hoisted(() => ({ GET: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { GET: mocks.GET } }));

const word = (id: string, content: string, lessonStartsAt: string) => ({
  ...{ id, content, lessonStartsAt },
  correction: null,
  lessonId: 'l1',
});

const WORDS = {
  items: [
    word('1', 'deadline', '2027-02-02T12:00:00Z'),
    // Still January in São Paulo.
    word('2', 'schedule', '2027-02-01T01:00:00Z'),
  ],
  nextCursor: null,
};

beforeEach(() => vi.resetAllMocks());

test('Deve agrupar o vocabulário por mês no fuso do professor e buscar na API', async () => {
  mocks.GET.mockResolvedValue(apiResult({ items: [], nextCursor: null }));
  renderWithQuery(<VocabularyList studentId="s1" timeZone="America/Sao_Paulo" firstPage={WORDS} />);
  expect(screen.getByRole('region', { name: 'fevereiro de 2027' })).toHaveTextContent('deadline');
  expect(screen.getByRole('region', { name: 'janeiro de 2027' })).toHaveTextContent('schedule');

  await userEvent.type(screen.getByRole('searchbox'), 'xyz');

  expect(await screen.findByText('Nenhuma palavra com essa busca.')).toBeInTheDocument();
  expect(mocks.GET).toHaveBeenLastCalledWith('/student/enrollments/{sid}/vocabulary', {
    params: { path: { sid: 's1' }, query: { q: 'xyz', cursor: undefined } },
  });
});

test('Deve buscar as aulas anteriores ao abrir a aba e carregar mais', async () => {
  const lesson = (id: string) => ({
    ...{ id, startsAt: '2027-01-05T17:00:00Z', durationMin: 60 },
    status: 'completed',
    isMakeup: false,
    meetingUrl: null,
  });
  mocks.GET.mockImplementation((_path, { params }) => {
    const { scope, cursor } = params.query;
    if (scope === 'upcoming') return Promise.resolve(apiResult({ items: [], nextCursor: null }));
    const page = cursor ? [lesson('b'), null] : [lesson('a'), 'p2'];
    return Promise.resolve(apiResult({ items: [page[0]], nextCursor: page[1] }));
  });
  renderWithQuery(
    <LessonTabs
      studentId="s1"
      timeZone="America/Sao_Paulo"
      upcoming={{ items: [], nextCursor: null }}
    />,
  );
  expect(screen.getByText(/Suas próximas aulas aparecem aqui/)).toBeInTheDocument();
  const scopes = () => mocks.GET.mock.calls.map(([, { params }]) => params.query.scope);
  expect(scopes()).not.toContain('past');

  await userEvent.click(screen.getByRole('tab', { name: 'Anteriores' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Ver mais' }));

  expect(await screen.findAllByRole('link', { name: /Realizada/ })).toHaveLength(2);
  expect(mocks.GET).toHaveBeenLastCalledWith('/student/enrollments/{sid}/lessons', {
    params: { path: { sid: 's1' }, query: { scope: 'past', cursor: 'p2' } },
  });
});
