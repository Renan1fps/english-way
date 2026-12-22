import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { CancelLessonDialog } from './cancel-lesson-dialog';

const mocks = vi.hoisted(() => ({ POST: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { POST: mocks.POST } }));
vi.mock('sonner', () => ({ toast: { success: mocks.toast } }));

const OUTCOME = 'Aula cancelada: o aluno ganhou 1 reposição válida até 20/02.';

async function cancelWith(reason: string) {
  renderWithQuery(<CancelLessonDialog lessonId="l1" canCancel />);
  await userEvent.click(screen.getByRole('button', { name: 'Cancelar aula' }));
  await userEvent.type(screen.getByLabelText('Motivo (opcional)'), reason);
  await userEvent.click(screen.getByRole('button', { name: 'Cancelar esta aula' }));
}

describe('Cancelar aula', () => {
  beforeEach(() => vi.clearAllMocks());

  test('Deve enviar o motivo e mostrar o resultado que a API devolve', async () => {
    mocks.POST.mockResolvedValue(apiResult({ outcome: { message: OUTCOME } }));

    await cancelWith('viagem');

    expect(await screen.findByText(OUTCOME)).toBeInTheDocument();
    expect(mocks.POST).toHaveBeenCalledWith('/teacher/lessons/{id}/cancel', {
      params: { path: { id: 'l1' } },
      body: { reason: 'viagem' },
    });
  });

  test('Deve mostrar o erro e manter o formulário quando a API recusa', async () => {
    mocks.POST.mockResolvedValue(apiResult({ code: 'LESSON_NOT_CANCELABLE' }, 409));

    await cancelWith('x');

    expect(await screen.findByRole('alert')).toHaveTextContent('aula agendada');
    expect(screen.getByLabelText('Motivo (opcional)')).toHaveValue('x');
  });
});
