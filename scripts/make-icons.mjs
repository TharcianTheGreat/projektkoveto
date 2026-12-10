// Generates the app icons in public/ from the SVG below. Run: npm run icons
import { Resvg } from '@resvg/resvg-js';
import { writeFileSync } from 'node:fs';

const ORANGE = '#e2692c';
const CREAM = '#fbf3e4';

/** The logo: an open "progress ring" on orange. rounded=false fills the whole square (maskable / Apple). */
function svg(rounded) {
  const bg = rounded
    ? `<rect width="512" height="512" rx="116" fill="${ORANGE}"/>`
    : `<rect width="512" height="512" fill="${ORANGE}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  ${bg}
  <path d="M376 256 A120 120 0 1 1 256 136" fill="none" stroke="${CREAM}" stroke-width="56" stroke-linecap="round"/>
  <circle cx="352" cy="160" r="30" fill="${CREAM}"/>
</svg>`;
}

function png(file, size, rounded) {
  const out = new Resvg(svg(rounded), { fitTo: { mode: 'width', value: size } }).render().asPng();
  writeFileSync(new URL(`../public/${file}`, import.meta.url), out);
  console.log(`public/${file} (${size}px)`);
}

png('icon-192.png', 192, true);
png('icon-512.png', 512, true);
png('icon-maskable-512.png', 512, false);
png('apple-touch-icon.png', 180, false);
writeFileSync(new URL('../public/favicon.svg', import.meta.url), svg(true));
console.log('public/favicon.svg');
