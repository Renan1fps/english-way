import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import type { Student } from '@/lib/students';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { EditStudentSheet } from './edit-student-sheet';

const mocks = vi.hoisted(() => ({
  GET: vi.fn(),
  PATCH: vi.fn(),
  refresh: vi.fn(),
  toast: vi.fn(),
}));
vi.mock('@/lib/api/client', () => ({ api: { GET: mocks.GET, PATCH: mocks.PATCH } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock('sonner', () => ({ toast: { success: mocks.toast } }));

const STUDENT: Student = {
  id: 's1',
  name: 'Ana',
  email: 'ana@example.com',
  phone: '+5511987654321',
  taxId: '***.***.***-25',
  cefrLevel: 'B1',
  goals: null,
  status: 'active',
  createdAt: '2027-01-01T00:00:00Z',
  updatedAt: '2027-01-01T00:00:00Z',
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.GET.mockResolvedValue(apiResult([]));
});

test('Deve arquivar o aluno sem reenviar o CPF mascarado', async () => {
  mocks.PATCH.mockResolvedValue(apiResult(STUDENT));
  renderWithQuery(<EditStudentSheet student={STUDENT} />);
  await userEvent.click(screen.getByRole('button', { name: 'Editar aluno' }));
  await userEvent.selectOptions(screen.getByLabelText('Situação'), 'Arquivado');
  await userEvent.clear(screen.getByLabelText('E-mail (opcional)'));

  await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

  await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalled());
  expect(mocks.PATCH).toHaveBeenCalledWith('/teacher/students/{id}', {
    params: { path: { id: 's1' } },
    body: {
      name: 'Ana',
      email: null,
      phone: '(11) 98765-4321',
      taxId: undefined,
      status: 'archived',
      goals: null,
    },
  });
});

const CONTRACTS = [
  { id: 'c1', type: 'monthly', status: 'active' },
  { id: 'c0', type: 'pack', status: 'ended' },
];

async function chooseArchived() {
  mocks.GET.mockResolvedValue(apiResult(CONTRACTS));
  renderWithQuery(<EditStudentSheet student={STUDENT} />);
  await userEvent.click(screen.getByRole('button', { name: 'Editar aluno' }));
  await userEvent.selectOptions(screen.getByLabelText('Situação'), 'Arquivado');
  return screen.findByRole('group', { name: 'Contratos ativos' });
}

const save = () => userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

test('Deve avisar sobre o contrato ativo e encerrá-lo antes de arquivar', async () => {
  mocks.PATCH.mockResolvedValue(apiResult(STUDENT));
  expect(await chooseArchived()).toHaveTextContent('Mensalidade');

  await save();

  await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalled());
  expect(mocks.PATCH.mock.calls.map(([path, { params }]) => [path, params.path.id])).toEqual([
    ['/teacher/contracts/{id}', 'c1'],
    ['/teacher/students/{id}', 's1'],
  ]);
});

test('Deve arquivar sem encerrar quando o professor escolher, avisando da cobrança', async () => {
  mocks.PATCH.mockResolvedValue(apiResult(STUDENT));
  const warning = await chooseArchived();

  await userEvent.click(screen.getByRole('checkbox', { name: 'Encerrar ao arquivar' }));
  expect(warning).toHaveTextContent('as cobranças e as aulas fixas continuam');
  await save();

  await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalled());
  expect(mocks.PATCH.mock.calls.map(([path]) => path)).toEqual(['/teacher/students/{id}']);
});

test('Não deve arquivar quando o contrato não pôde ser encerrado', async () => {
  mocks.PATCH.mockResolvedValue(apiResult({ code: 'CONTRACT_NOT_ACTIVE' }, 409));
  await chooseArchived();

  await save();

  expect(await screen.findByRole('alert')).toHaveTextContent('não está mais ativo');
  expect(mocks.PATCH).toHaveBeenCalledTimes(1);
});
