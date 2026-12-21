import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const ESLINT_BIN = join(dirname(require.resolve('eslint/package.json')), 'bin/eslint.js');
const CONFIG = resolve(__dirname, '../eslint.config.mjs');

const FIXTURES: Record<string, string> = {
  'src/modules/alpha/index.ts': "export * from './alpha.service';",
  'src/modules/alpha/alpha.service.ts': 'export const alpha = 1;',
  'src/modules/alpha/dto/inside.ts': "export * from '../alpha.service';",
  'src/modules/beta/public.ts': "export * from '../alpha';",
  'src/modules/beta/public-file.ts': "export * from '../alpha/index';",
  'src/modules/beta/internal.ts': "export * from '../alpha/alpha.service';",
  'src/modules/beta/domain/nest.ts': "import '@nestjs/common';",
  'src/modules/beta/domain/orm.ts': "import 'typeorm';\nimport 'typeorm/driver/postgres';",
  'src/modules/beta/domain/pure.ts': "import 'node:crypto';",
  'src/modules/beta/beta.module.ts': "import '@nestjs/common';\nimport 'typeorm';",
};

/** Lints the fixtures with the real configuration and returns the rules broken by each file. */
function lintFixtures(directory: string): Record<string, string[]> {
  for (const [file, code] of Object.entries(FIXTURES)) {
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), `${code}\n`);
  }
  const { stdout, stderr } = spawnSync(
    process.execPath,
    [ESLINT_BIN, '--config', CONFIG, '--format', 'json', '.'],
    {
      cwd: directory,
      encoding: 'utf8',
      env: { ...process.env, ESLINT_PLUGIN_BOUNDARIES_ROOT_PATH: directory },
    },
  );
  if (!stdout) throw new Error(stderr);
  const results: { filePath: string; messages: { ruleId: string }[] }[] = JSON.parse(stdout);
  return Object.fromEntries(
    results.map(({ filePath, messages }) => [
      filePath.slice(filePath.indexOf('src')).replaceAll('\\', '/'),
      messages.map((message) => message.ruleId),
    ]),
  );
}

describe('Limites entre módulos', () => {
  let directory: string;
  let broken: Record<string, string[]>;

  beforeAll(() => {
    directory = mkdtempSync(join(tmpdir(), 'module-boundaries-'));
    broken = lintFixtures(directory);
  });

  afterAll(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  test.each([
    'src/modules/alpha/index.ts',
    'src/modules/alpha/dto/inside.ts',
    'src/modules/beta/public.ts',
    'src/modules/beta/public-file.ts',
    'src/modules/beta/domain/pure.ts',
    'src/modules/beta/beta.module.ts',
  ])('Deve aceitar %s', (file) => {
    expect(broken[file]).toEqual([]);
  });

  test.each([
    ['src/modules/beta/internal.ts', ['boundaries/dependencies']],
    ['src/modules/beta/domain/nest.ts', ['no-restricted-imports']],
    ['src/modules/beta/domain/orm.ts', ['no-restricted-imports', 'no-restricted-imports']],
  ])('Não deve aceitar %s', (file, rules) => {
    expect(broken[file]).toEqual(rules);
  });
});
