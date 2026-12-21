import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Same depth from src/ and dist/: the API directory and then the repository root.
const ENV_FILES = ['../../../.env', '../../../../../.env'];

// Variables already in the environment win. Tests define their own and never read .env.
if (process.env.NODE_ENV !== 'test') {
  ENV_FILES.map((file) => resolve(__dirname, file))
    .filter((path) => existsSync(path))
    .forEach((path) => process.loadEnvFile(path));
}
