import { screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import StudentLessonPage from './page';

const mocks = vi.hoisted(() => ({ GET: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@/lib/api/server', () => ({
  createServerApiClient: () => Promise.resolve({ GET: mocks.GET }),
}));
vi.mock('@/lib/api/me', () => ({
  getMe: () =>
    Promise.resolve({ enrollments: [{ studentId: 's1', teacherTimezone: 'America/Sao_Paulo' }] }),
}));

const material = (id: string, lessonId: string | null, title: string) => ({
  ...{ id, lessonId, title, kind: 'link' },
  createdAt: '2027-01-10T12:00:00Z',
});

test('Deve mostrar só os materiais desta aula', async () => {
  const lesson = {
    startsAt: '2027-01-10T12:00:00Z',
    durationMin: 60,
    status: 'completed',
    log: null,
  };
  const materials = [
    material('m1', 'l1', 'Texto da aula'),
    material('m2', 'l2', 'De outra aula'),
    material('m3', null, 'Sem aula'),
  ];
  mocks.GET.mockImplementation((path: string) =>
    Promise.resolve(apiResult(path.endsWith('materials') ? materials : lesson)),
  );

  renderWithQuery(
    await StudentLessonPage({ params: Promise.resolve({ sid: 's1', lessonId: 'l1' }) }),
  );

  expect(screen.getByRole('link', { name: /Texto da aula/ })).toHaveAttribute(
    'href',
    '/api/v1/student/enrollments/s1/materials/m1/download',
  );
  expect(screen.queryByText('De outra aula')).not.toBeInTheDocument();
  expect(screen.queryByText('Sem aula')).not.toBeInTheDocument();
});
