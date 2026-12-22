import { afterEach, describe, expect, test, vi } from 'vitest';
import { putFile, UploadError } from './upload';

class FakeRequest {
  static status = 200;
  static last: FakeRequest;
  upload: { onprogress?: (event: { loaded: number; total: number }) => void } = {};
  onload?: () => void;
  onerror?: () => void;
  status = FakeRequest.status;
  open = vi.fn();
  setRequestHeader = vi.fn();
  constructor() {
    FakeRequest.last = this;
  }
  send() {
    this.upload.onprogress?.({ loaded: 5, total: 10 });
    this.onload?.();
  }
}

const put = (onProgress = vi.fn()) =>
  putFile({
    url: 'http://storage/key',
    headers: { 'Content-Type': 'application/pdf' },
    file: new Blob(['x']),
    onProgress,
  });

describe('Envio para o armazenamento', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('Deve enviar com os cabeçalhos assinados e informar o progresso', async () => {
    FakeRequest.status = 200;
    vi.stubGlobal('XMLHttpRequest', FakeRequest);
    const onProgress = vi.fn();

    await put(onProgress);

    expect(FakeRequest.last.open).toHaveBeenCalledWith('PUT', 'http://storage/key');
    expect(FakeRequest.last.setRequestHeader).toHaveBeenCalledWith(
      'Content-Type',
      'application/pdf',
    );
    expect(onProgress).toHaveBeenCalledWith(0.5);
  });

  test('Não deve dar o envio por feito quando o armazenamento recusa', async () => {
    FakeRequest.status = 403;
    vi.stubGlobal('XMLHttpRequest', FakeRequest);

    await expect(put()).rejects.toThrow(UploadError);
  });
});
