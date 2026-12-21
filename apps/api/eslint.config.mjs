import { defineConfig } from 'eslint/config';
import boundaries from 'eslint-plugin-boundaries';
import root from '../../eslint.config.mjs';

export default defineConfig(
  ...root,
  // A module is reached only through its index.ts (ADR-005). Imports inside a module are not checked.
  {
    files: ['**/*.ts'],
    plugins: { boundaries },
    settings: {
      'boundaries/root-path': import.meta.dirname,
      'boundaries/elements': [{ type: 'module', pattern: 'src/modules/*' }],
      'import/resolver': { node: { extensions: ['.ts', '.js'] } },
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'allow',
          policies: [
            {
              from: { element: { type: 'module' } },
              disallow: { to: { element: { type: 'module' } } },
              message: 'Import another module only through its index.ts (ADR-005).',
            },
            {
              from: { element: { type: 'module' } },
              allow: { to: { element: { type: 'module', fileInternalPath: 'index.ts' } } },
            },
          ],
        },
      ],
    },
  },
  // The domain is pure TypeScript (ADR-009).
  {
    files: ['**/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(@nestjs/|typeorm(/|-|$))',
              message: 'Files under domain/ must not import NestJS or TypeORM (ADR-009).',
            },
          ],
        },
      ],
    },
  },
);
