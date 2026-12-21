// Runs before `dev` and `build`. Usage: node scripts/fetch-fonts.mjs [folder]
import path from 'node:path';
import { fetchFonts } from './fonts.mjs';

const [folder = path.resolve(import.meta.dirname, '../src/app/fonts')] = process.argv.slice(2);

try {
  await fetchFonts({ folder });
} catch (error) {
  console.error(
    `${error.message}\nThe web app needs General Sans to run and build. Check the network, then run: npm run fonts -w apps/web`,
  );
  process.exitCode = 1;
}
