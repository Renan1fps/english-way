import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { CancelLesson } from './cancel-lesson';

const mocks = vi.hoisted(() => ({ POST: vi.fn(), refresh: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { POST: mocks.POST } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));

const renderCancel = (isCancelable = true) =>
  renderWithQuery(
    <CancelLesson
      studentId="s1"
      lessonId="l1"
      when="qui., 14 de jan. às 14:00"
      isCancelable={isCancelable}
    />,
  );

const openDialog = () => userEvent.click(screen.getByRole('button', { name: 'Cancelar aula' }));

describe('Cancelar aula', () => {
  beforeEach(() => vi.resetAllMocks());

  test('Deve avisar a consequência antes de confirmar', async () => {
    renderCancel();

    await openDialog();

    expect(screen.getByRole('dialog')).toHaveAccessibleName(
      'Cancelar a aula de qui., 14 de jan. às 14:00?',
    );
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      /pode contar como dada e não gerar reposição/,
    );
    expect(mocks.POST).not.toHaveBeenCalled();
  });

  test('Deve mostrar o resultado da API e o caminho para a reposição', async () => {
    const message = 'Cancelamento dentro do prazo: você ganhou 1 reposição válida até 13/02.';
    const outcome = { message, makeupGranted: true, makeupReturned: false };
    mocks.POST.mockResolvedValue(apiResult({ outcome }));
    renderCancel();
    await openDialog();
    await userEvent.type(screen.getByLabelText('Motivo (opcional)'), ' viagem ');

    await userEvent.click(screen.getByRole('button', { name: 'Confirmar cancelamento' }));

    expect(await screen.findByRole('status')).toHaveTextContent(message);
    expect(screen.getByRole('link', { name: 'Marcar reposição' })).toHaveAttribute(
      'href',
      '/aluno/s1/reposicoes',
    );
    expect(mocks.POST).toHaveBeenCalledWith(
      '/student/enrollments/{sid}/lessons/{lessonId}/cancel',
      { params: { path: { sid: 's1', lessonId: 'l1' } }, body: { reason: 'viagem' } },
    );
  });

  test('Deve explicar quando a aula já não pode ser cancelada', async () => {
    mocks.POST.mockResolvedValue(apiResult({ code: 'LESSON_NOT_CANCELABLE' }, 409));
    renderCancel();
    await openDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Confirmar cancelamento' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('já não pode ser cancelada');
  });

  test('Não deve oferecer o cancelamento de uma aula que já passou', () => {
    renderCancel(false);

    expect(screen.queryByRole('button', { name: 'Cancelar aula' })).not.toBeInTheDocument();
  });
});
