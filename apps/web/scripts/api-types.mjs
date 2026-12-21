// Generates src/lib/api/schema.d.ts from the API's OpenAPI document.
// Usage: node scripts/api-types.mjs [openapi.json] [schema.d.ts]
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import openapiTS, { astToString, COMMENT_HEADER } from 'openapi-typescript';

// The client's baseUrl already ends in this prefix. Swagger may or may not repeat it in the
// document's paths, depending on how the API builds it, so it is removed when present.
const API_PREFIX = '/api/v1';

const webRoot = path.resolve(import.meta.dirname, '..');
const [
  input = path.join(webRoot, '../api/openapi.json'),
  output = path.join(webRoot, 'src/lib/api/schema.d.ts'),
] = process.argv.slice(2);

if (!existsSync(input)) {
  console.error(
    `OpenAPI document not found: ${input}\nRun first: npm run openapi:export -w apps/api`,
  );
  process.exit(1);
}

const document = JSON.parse(await readFile(input, 'utf8'));
document.paths = Object.fromEntries(
  Object.entries(document.paths ?? {}).map(([route, item]) => [
    route.startsWith(`${API_PREFIX}/`) ? route.slice(API_PREFIX.length) : route,
    item,
  ]),
);
await writeFile(output, COMMENT_HEADER + astToString(await openapiTS(document)));
