import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { MAX_FILE_SIZE_BYTES } from '@/lib/materials';
import { UploadError } from '@/lib/upload';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { MaterialsPanel } from './materials-panel';

const mocks = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  DELETE: vi.fn(),
  putFile: vi.fn(),
}));
vi.mock('@/lib/api/client', () => ({
  api: { GET: mocks.GET, POST: mocks.POST, DELETE: mocks.DELETE },
  API_BASE_PATH: '/api/v1',
}));
vi.mock('@/lib/upload', async (original) => ({
  ...(await original<typeof import('@/lib/upload')>()),
  putFile: mocks.putFile,
}));

const MATERIAL = {
  id: 'm1',
  kind: 'file',
  title: 'Phrasal verbs',
  studentId: 's1',
  sizeBytes: 2048,
  createdAt: '2027-01-05T12:00:00Z',
};
const UPLOAD = {
  uploadUrl: 'http://storage/put',
  storageKey: 'teachers/t/materials/u/aula.pdf',
  headers: { 'Content-Type': 'application/pdf' },
};

const open = () => renderWithQuery(<MaterialsPanel timeZone="America/Sao_Paulo" studentId="s1" />);
const pdf = (size = 4) => {
  const file = new File(['%PDF'], 'aula.pdf', { type: 'application/pdf' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

async function choose(file: File) {
  await userEvent.click(screen.getByRole('button', { name: 'Enviar arquivo' }));
  const sheet = within(screen.getByRole('dialog'));
  // A change event, because user-event drops the files the accept attribute excludes.
  fireEvent.change(sheet.getByLabelText('Arquivo'), { target: { files: [file] } });
  return sheet;
}

describe('Materiais', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.GET.mockImplementation((path: string) =>
      Promise.resolve(
        apiResult(
          path === '/teacher/materials'
            ? [MATERIAL]
            : path === '/teacher/students'
              ? []
              : { items: [] },
        ),
      ),
    );
    mocks.POST.mockImplementation((path: string) =>
      Promise.resolve(apiResult(path.endsWith('upload-url') ? UPLOAD : MATERIAL, 201)),
    );
    mocks.putFile.mockResolvedValue(undefined);
  });

  test('Deve enviar o arquivo direto ao armazenamento e salvar o material do aluno', async () => {
    open();
    const sheet = await choose(pdf());
    expect(sheet.getByLabelText('Título')).toHaveValue('aula');

    await userEvent.click(sheet.getByRole('button', { name: 'Enviar arquivo' }));

    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mocks.POST).toHaveBeenNthCalledWith(1, '/teacher/materials/upload-url', {
      body: { filename: 'aula.pdf', mime: 'application/pdf', size: 4 },
    });
    expect(mocks.putFile).toHaveBeenCalledWith(
      expect.objectContaining({ url: UPLOAD.uploadUrl, headers: UPLOAD.headers }),
    );
    expect(mocks.POST).toHaveBeenNthCalledWith(2, '/teacher/materials', {
      body: { kind: 'file', title: 'aula', studentId: 's1', storageKey: UPLOAD.storageKey },
    });
  });

  test.each([
    [pdf(MAX_FILE_SIZE_BYTES + 1), '20 MB'],
    [new File(['MZ'], 'virus.exe', { type: 'application/x-msdownload' }), 'não é aceito'],
  ])('Não deve enviar um arquivo fora das regras (%#)', async (file, problem) => {
    open();
    const sheet = await choose(file);

    await userEvent.click(sheet.getByRole('button', { name: 'Enviar arquivo' }));

    expect(sheet.getByRole('alert')).toHaveTextContent(problem);
    expect(mocks.POST).not.toHaveBeenCalled();
  });

  test('Não deve salvar o material quando o envio do arquivo falha', async () => {
    mocks.putFile.mockRejectedValue(new UploadError('Upload failed'));
    open();
    const sheet = await choose(pdf());

    await userEvent.click(sheet.getByRole('button', { name: 'Enviar arquivo' }));

    expect(await sheet.findByRole('alert')).toHaveTextContent('Não foi possível enviar');
    expect(mocks.POST).toHaveBeenCalledTimes(1);
  });

  test('Deve salvar um link', async () => {
    open();
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar link' }));
    const sheet = within(screen.getByRole('dialog'));
    await userEvent.type(sheet.getByLabelText('Link'), 'https://example.com/video');
    await userEvent.type(sheet.getByLabelText('Título'), 'Vídeo');

    await userEvent.click(sheet.getByRole('button', { name: 'Salvar link' }));

    expect(mocks.POST).toHaveBeenCalledWith('/teacher/materials', {
      body: { kind: 'link', title: 'Vídeo', studentId: 's1', url: 'https://example.com/video' },
    });
  });

  test('Deve excluir só depois de confirmar', async () => {
    mocks.DELETE.mockResolvedValue(apiResult(undefined, 204));
    open();

    await userEvent.click(await screen.findByRole('button', { name: 'Excluir' }));
    expect(mocks.DELETE).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Excluir material' }));

    expect(mocks.DELETE).toHaveBeenCalledWith('/teacher/materials/{id}', {
      params: { path: { id: 'm1' } },
    });
  });

  test('Deve manter a lista e esconder o envio quando o plano não inclui materiais', async () => {
    mocks.GET.mockImplementation((path: string) => {
      if (path === '/teacher/subscription') {
        return Promise.resolve(apiResult({ status: 'active', features: [] }));
      }
      return Promise.resolve(apiResult(path === '/teacher/materials' ? [MATERIAL] : []));
    });
    open();

    expect(await screen.findByRole('note')).toHaveTextContent('não inclui materiais');
    expect(await screen.findByText('Phrasal verbs')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enviar arquivo' })).not.toBeInTheDocument();
  });
});
