import { screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { LevelsPanel } from './levels-panel';

vi.mock('@/lib/api/client', () => ({ api: { GET: () => Promise.resolve(apiResult([])) } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

afterEach(() => vi.useRealTimers());

test.each([
  ['America/Sao_Paulo', '2027-01-12'],
  ['Asia/Tokyo', '2027-01-13'],
])('Deve sugerir o dia de hoje no fuso do professor (%s)', (timeZone, day) => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-13T01:00:00Z') });

  renderWithQuery(<LevelsPanel studentId="s1" timeZone={timeZone} />);

  expect(screen.getByLabelText('Data')).toHaveValue(day);
});
