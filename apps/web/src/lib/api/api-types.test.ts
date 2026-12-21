// @vitest-environment node
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeEach, expect, test } from 'vitest';

const run = promisify(execFile);
const script = path.resolve(import.meta.dirname, '../../../scripts/api-types.mjs');
let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'api-types-'));
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

test.each(['/api/v1/health', '/health'])(
  'Deve gerar a rota %s sem o prefixo do baseUrl',
  async (route) => {
    const input = path.join(folder, 'openapi.json');
    const output = path.join(folder, 'schema.d.ts');
    const operation = { get: { responses: { 200: { description: 'ok' } } } };
    const document = { openapi: '3.0.0', info: {}, paths: { [route]: operation } };
    await writeFile(input, JSON.stringify(document));
    await run(process.execPath, [script, input, output]);
    const types = await readFile(output, 'utf8');
    expect(types).toContain('"/health": {');
    expect(types).not.toContain('"/api/v1');
  },
);

test('Não deve gerar tipos quando o documento OpenAPI não existe', async () => {
  const input = path.join(folder, 'missing.json');
  await expect(run(process.execPath, [script, input])).rejects.toMatchObject({
    code: 1,
    stderr: expect.stringContaining('openapi:export'),
  });
});
