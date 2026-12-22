// Renders the PNG icons of the PWA from the app mark. Run after changing the mark, and commit them.
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const webRoot = path.resolve(import.meta.dirname, '..');
const BLUE = '#2450ff';
const MARK =
  '<path d="M152 176h208M256 176v192" fill="none" stroke="#fff" stroke-width="56" stroke-linecap="round"/>';

// A maskable icon is cropped by the system: full bleed, with the mark inside the safe zone.
const svg = ({ radius, scale }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
    <rect width="512" height="512" rx="${radius}" fill="${BLUE}"/>
    <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${MARK}</g>
  </svg>`;

const ROUNDED = { radius: 112, scale: 1 };
const FULL_BLEED = { radius: 0, scale: 0.8 };
const ICONS = [
  ['public/icons/icon-192.png', 192, ROUNDED],
  ['public/icons/icon-512.png', 512, ROUNDED],
  ['public/icons/maskable-192.png', 192, FULL_BLEED],
  ['public/icons/maskable-512.png', 512, FULL_BLEED],
  // iOS rounds the corners itself and ignores transparency.
  ['src/app/apple-icon.png', 180, { radius: 0, scale: 1 }],
];

for (const [file, size, shape] of ICONS) {
  const png = await sharp(Buffer.from(svg(shape)))
    .resize(size, size)
    .png()
    .toBuffer();
  await writeFile(path.join(webRoot, file), png);
}
