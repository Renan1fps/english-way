import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import type { Student } from '@/lib/students';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { EditStudentSheet } from './edit-student-sheet';

const mocks = vi.hoisted(() => ({ PATCH: vi.fn(), refresh: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { PATCH: mocks.PATCH } }));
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
