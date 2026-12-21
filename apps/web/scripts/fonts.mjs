// General Sans is downloaded, never committed: its license (src/app/fonts/FFL.txt) allows
// self-hosting but not redistribution, and this repository is public.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Fontshare's own files, unmodified, as its CSS API lists them:
// https://api.fontshare.com/v2/css?f[]=general-sans@400,500,600
// If Fontshare ships a new version, update the URLs and checksums together.
const CDN = 'https://cdn.fontshare.com/wf';

export const FONTS = [
  {
    file: 'GeneralSans-Regular.woff2',
    url: `${CDN}/MFQT7HFGCR2L5ULQTW6YXYZXXHMPKLJ3/YWQ244D6TACUX5JBKATPOW5I5MGJ3G73/7YY3ZAAE3TRV2LANYOLXNHTPHLXVWTKH.woff2`,
    sha256: '3ec2be771caf168b077ca05af4df1dace77088e2b3a27da570036e61be58a039',
  },
  {
    file: 'GeneralSans-Medium.woff2',
    url: `${CDN}/3RZHWSNONLLWJK3RLPEKUZOMM56GO4LJ/BPDRY7AHVI3MCDXXVXTQQ76H3UXA63S3/SB2OEB6IKZPRR6JT4GFJ2TFT6HBB6AZN.woff2`,
    sha256: 'c30377df1de8444d07161725c751f458beec07c28034df2fd275d1aa587a239f',
  },
  {
    file: 'GeneralSans-Semibold.woff2',
    url: `${CDN}/K46YRH762FH3QJ25IQM3VAXAKCHEXXW4/ISLWQPUZHZF33LRIOTBMFOJL57GBGQ4B/3ZLMEXZEQPLTEPMHTQDAUXP5ZZXCZAEN.woff2`,
    sha256: '94a2a0e1ef59728eb65498ed7fe26e5af7e2858a3a4a278a89ac1f83a0544945',
  },
];

const DOWNLOAD_TIMEOUT_MS = 30_000;

// Downloads into `folder` every font that is not already there with the expected checksum.
export async function fetchFonts({ folder, fonts = FONTS, fetch = globalThis.fetch }) {
  await mkdir(folder, { recursive: true });
  await Promise.all(fonts.map((font) => fetchFont({ folder, font, fetch })));
}

async function fetchFont({ folder, font, fetch }) {
  const target = path.join(folder, font.file);
  if (await isIntact(target, font.sha256)) {
    return;
  }
  const bytes = await download(font.url, fetch);
  if (checksum(bytes) !== font.sha256) {
    throw new Error(`Checksum mismatch for ${font.file}, downloaded from ${font.url}`);
  }
  // Written aside and renamed, so an interrupted run never leaves half a font behind.
  await writeFile(`${target}.tmp`, bytes);
  await rename(`${target}.tmp`, target);
}

async function isIntact(file, expected) {
  try {
    return checksum(await readFile(file)) === expected;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

async function download(url, fetch) {
  const signal = AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS);
  const response = await fetch(url, { signal }).catch((error) => {
    const reason = error.cause?.message ?? error.message;
    throw new Error(`Could not reach ${url}: ${reason}`, { cause: error });
  });
  if (!response.ok) {
    throw new Error(`Could not download ${url}: HTTP ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

function checksum(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}
