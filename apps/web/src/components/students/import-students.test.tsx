import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { ImportStudents } from './import-students';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { GET: mocks.GET, POST: mocks.POST } }));

const RESULT = {
  created: 1,
  skipped: 1,
  failed: 1,
  rows: [
    { row: 2, status: 'created', studentId: 'abc' },
    { row: 3, status: 'skipped', errors: ['Já existe um aluno com este e-mail'] },
    { row: 4, status: 'failed', errors: ['Nome é obrigatório', 'CPF inválido'] },
  ],
};

async function upload() {
  const file = new File(['nome\nAna'], 'alunos.csv', { type: 'application/octet-stream' });
  await userEvent.upload(screen.getByLabelText('Planilha em CSV'), file);
  await userEvent.click(screen.getByRole('button', { name: 'Importar alunos' }));
}

describe('Importação de planilha', () => {
  beforeEach(() => vi.resetAllMocks());

  test('Deve mostrar o resultado de cada linha com o motivo', async () => {
    mocks.POST.mockResolvedValue(apiResult(RESULT));
    renderWithQuery(<ImportStudents />);

    await upload();

    const [, created, skipped, failed] = await screen.findAllByRole('row');
    expect(created).toHaveTextContent('2Criado');
    expect(within(created!).getByRole('link')).toHaveAttribute('href', '/app/alunos/abc');
    expect(skipped).toHaveTextContent('3IgnoradoJá existe um aluno com este e-mail');
    expect(failed).toHaveTextContent('4FalhouNome é obrigatório. CPF inválido');
    expect(screen.getByRole('status')).toHaveTextContent('1 criado, 1 ignorado, 1 com erro.');
  });

  test('Deve enviar o arquivo como text/csv', async () => {
    mocks.POST.mockResolvedValue(apiResult(RESULT));
    renderWithQuery(<ImportStudents />);

    await upload();

    const [, options] = mocks.POST.mock.calls[0]!;
    const form = options.bodySerializer() as FormData;
    expect((form.get('file') as File).type).toBe('text/csv');
  });

  test('Não deve mostrar a tabela quando o arquivo é recusado', async () => {
    mocks.POST.mockResolvedValue(apiResult({ code: 'CSV_MISSING_NAME_COLUMN' }, 400));
    renderWithQuery(<ImportStudents />);

    await upload();

    expect(await screen.findByRole('alert')).toHaveTextContent('Falta a coluna "nome"');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('Deve trocar o formulário pelo aviso quando o plano não inclui importação', async () => {
    mocks.GET.mockResolvedValue(apiResult({ status: 'active', features: [] }));
    renderWithQuery(<ImportStudents />);

    expect(await screen.findByRole('note')).toHaveTextContent('não inclui a importação');
    expect(screen.queryByLabelText('Planilha em CSV')).not.toBeInTheDocument();
  });
});
