// @vitest-environment node
import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fetchFonts, FONTS } from '../../scripts/fonts.mjs';

const CONTENT = 'font bytes';
const font = {
  file: 'Test.woff2',
  url: 'https://fonts.test/Test.woff2',
  sha256: createHash('sha256').update(CONTENT).digest('hex'),
};
const fetch = vi.fn<typeof globalThis.fetch>();
let folder: string;

const run = () => fetchFonts({ folder, fonts: [font], fetch });
const saved = () => readFile(path.join(folder, font.file), 'utf8');

beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'fonts-'));
  fetch.mockReset().mockImplementation(async () => new Response(CONTENT));
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

test('Deve baixar a fonte que falta', async () => {
  await run();
  expect(fetch.mock.calls[0]![0]).toBe(font.url);
  expect(await saved()).toBe(CONTENT);
  expect(await readdir(folder)).toEqual([font.file]);
});

test('Não deve baixar de novo uma fonte que já está íntegra', async () => {
  await writeFile(path.join(folder, font.file), CONTENT);
  await run();
  expect(fetch).not.toHaveBeenCalled();
});

test('Deve substituir um arquivo corrompido', async () => {
  await writeFile(path.join(folder, font.file), 'half a f');
  await run();
  expect(await saved()).toBe(CONTENT);
});

test.each([
  ['uma resposta de erro', () => new Response('not found', { status: 404 }), /HTTP 404/],
  ['um conteúdo diferente', () => new Response('<html>'), /Checksum mismatch for Test\.woff2/],
])('Não deve gravar %s', async (_, answer, message) => {
  fetch.mockImplementation(async () => answer());
  await expect(run()).rejects.toThrow(message);
  expect(await readdir(folder)).toEqual([]);
});

test('Deve dizer qual endereço não respondeu quando a rede falha', async () => {
  fetch.mockRejectedValue(new TypeError('fetch failed', { cause: new Error('ENOTFOUND') }));
  await expect(run()).rejects.toThrow(`Could not reach ${font.url}: ENOTFOUND`);
});

test('Deve baixar os três pesos do Fontshare com checksum fixo', () => {
  expect(FONTS.map(({ file }) => file)).toEqual([
    'GeneralSans-Regular.woff2',
    'GeneralSans-Medium.woff2',
    'GeneralSans-Semibold.woff2',
  ]);
  for (const { url, sha256 } of FONTS) {
    expect(new URL(url).origin).toBe('https://cdn.fontshare.com');
    expect(sha256).toMatch(/^[0-9a-f]{64}$/);
  }
});
