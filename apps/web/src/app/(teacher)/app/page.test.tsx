import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import SchedulePage from './page';

const mocks = vi.hoisted(() => ({ GET: vi.fn() }));
vi.mock('@/lib/api/server', () => ({
  createServerApiClient: () => Promise.resolve({ GET: mocks.GET }),
}));
vi.mock('@/lib/teacher', () => ({
  getTeacherTimeZone: () => Promise.resolve('America/Sao_Paulo'),
}));
// The agenda has its own tests: only what the page puts above it matters here.
vi.mock('@/components/schedule/agenda', () => ({
  Agenda: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const DONE = {
  '/teacher/students': [{ id: 's1' }],
  '/teacher/policy': { isConfigured: true },
  '/teacher/availability': { windows: [{ weekday: 1 }] },
  '/teacher/onboarding': { hasContracts: true, hasInvites: true },
};

async function open(changes: Partial<Record<keyof typeof DONE, unknown>>) {
  const answers: Record<string, unknown> = { ...DONE, ...changes };
  mocks.GET.mockImplementation((path: string) => Promise.resolve(apiResult(answers[path])));
  render(await SchedulePage({ searchParams: Promise.resolve({}) }));
}

const step = (name: string) => screen.getByRole('link', { name: new RegExp(name) });

describe('Primeiros passos', () => {
  beforeEach(() => vi.resetAllMocks());

  test.each([
    ['/teacher/onboarding', { hasContracts: false, hasInvites: true }, 'Criar contratos'],
    ['/teacher/onboarding', { hasContracts: true, hasInvites: false }, 'Enviar convites'],
    ['/teacher/availability', { windows: [] }, 'Definir disponibilidade'],
  ] as const)('Deve manter a lista enquanto faltar um passo (%#)', async (path, answer, label) => {
    await open({ [path]: answer });

    expect(step(label)).not.toHaveTextContent('Feito');
    expect(step('Importar alunos')).toHaveTextContent('Feito');
  });

  test('Deve esconder a lista quando tudo foi feito', async () => {
    await open({});

    expect(screen.queryByRole('heading', { name: 'Primeiros passos' })).not.toBeInTheDocument();
  });
});
