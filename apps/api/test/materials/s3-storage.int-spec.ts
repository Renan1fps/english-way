import { CreateBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { GenericContainer, Wait } from 'testcontainers';
import type { StartedTestContainer } from 'testcontainers';
import { S3StorageService } from '../../src/common/storage';

// The same image as docker-compose.yml.
const MINIO_IMAGE = 'cgr.dev/chainguard/minio:latest';
const MINIO_PORT = 9000;
const CREDENTIALS = { accessKeyId: 'teacherhub', secretAccessKey: 'teacherhub-local' };
const KEY = 'teachers/t/materials/u/aula.pdf';
const BODY = '%PDF-1.7 test';
const START_TIMEOUT_MS = 180_000;

let minio: StartedTestContainer;
let storage: S3StorageService;

beforeAll(async () => {
  minio = await new GenericContainer(MINIO_IMAGE)
    .withCommand(['server', '/data'])
    .withEnvironment({
      MINIO_ROOT_USER: CREDENTIALS.accessKeyId,
      MINIO_ROOT_PASSWORD: CREDENTIALS.secretAccessKey,
    })
    .withExposedPorts(MINIO_PORT)
    .withWaitStrategy(Wait.forHttp('/minio/health/ready', MINIO_PORT))
    .start();
  const endpoint = `http://${minio.getHost()}:${minio.getMappedPort(MINIO_PORT)}`;
  const settings = { endpoint, region: 'us-east-1', forcePathStyle: true };
  const admin = new S3Client({ ...settings, credentials: CREDENTIALS });
  await admin.send(new CreateBucketCommand({ Bucket: 'materials' }));
  admin.destroy();
  storage = new S3StorageService({ ...settings, ...CREDENTIALS, bucket: 'materials' });
}, START_TIMEOUT_MS);

afterAll(async () => {
  await minio?.stop();
});

const presign = () =>
  storage.presignPut({ key: KEY, mime: 'application/pdf', sizeBytes: BODY.length });

async function upload(key: string): Promise<void> {
  const file = { key, mime: 'application/pdf', sizeBytes: BODY.length };
  const { uploadUrl, headers } = await storage.presignPut(file);
  await fetch(uploadUrl, { method: 'PUT', headers, body: BODY });
}

describe('S3StorageService contra o MinIO', () => {
  test('Deve enviar, consultar, baixar e apagar pelas URLs assinadas', async () => {
    const { uploadUrl, headers } = await presign();
    const put = await fetch(uploadUrl, { method: 'PUT', headers, body: BODY });
    expect(put.status).toBe(200);
    expect(await storage.head(KEY)).toEqual({ mime: 'application/pdf', sizeBytes: BODY.length });
    const get = await fetch(await storage.presignGet(KEY, 'aula.pdf'));
    expect(await get.text()).toBe(BODY);
    expect(get.headers.get('content-disposition')).toBe('attachment; filename="aula.pdf"');
    await storage.delete(KEY);
    expect(await storage.head(KEY)).toBeNull();
    await expect(storage.delete(KEY)).resolves.toBeUndefined();
  });

  test('Deve apagar todos os arquivos de um prefixo, e só eles', async () => {
    const keys = ['teachers/a/materials/1/x.pdf', 'teachers/a/materials/2/y.pdf'];
    const other = 'teachers/ab/materials/3/z.pdf';
    for (const key of [...keys, other]) await upload(key);
    await storage.deletePrefix('teachers/a/');
    for (const key of keys) expect(await storage.head(key)).toBeNull();
    expect(await storage.head(other)).not.toBeNull();
  });

  test.each([
    ['outro tamanho', { 'Content-Type': 'application/pdf' }, `${BODY} and more`],
    ['outro tipo', { 'Content-Type': 'text/html' }, BODY],
  ])('Não deve aceitar um envio com %s', async (_case, headers, body) => {
    const { uploadUrl } = await presign();
    const put = await fetch(uploadUrl, { method: 'PUT', headers, body });
    expect(put.status).toBe(403);
    expect(await storage.head(KEY)).toBeNull();
  });

  test('Deve assinar por 10 minutos', async () => {
    const { uploadUrl } = await presign();
    expect(new URL(uploadUrl).searchParams.get('X-Amz-Expires')).toBe('600');
  });
});

describe('S3StorageService sem configuração', () => {
  test('Não deve assinar nada', async () => {
    const unconfigured = new S3StorageService(null);
    await expect(unconfigured.head(KEY)).rejects.toMatchObject({ code: 'STORAGE_NOT_CONFIGURED' });
  });
});
