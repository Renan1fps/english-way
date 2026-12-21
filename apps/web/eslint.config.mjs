import nextPlugin from '@next/eslint-plugin-next';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import rootConfig from '../../eslint.config.mjs';

// eslint-config-next still needs ESLint 9, so the Next plugin is used directly.
export default defineConfig(
  globalIgnores(['.next/', 'next-env.d.ts', 'src/lib/api/schema.d.ts']),
  rootConfig,
  nextPlugin.configs['core-web-vitals'],
  reactHooks.configs.flat['recommended-latest'],
);
