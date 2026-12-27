/** Rysuje ikonę aplikacji z tych samych kształtów co gra: node scripts/icon.mjs */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const petal = (len, w) => `M0 0C${w} ${-len * 0.28} ${w} ${-len * 0.72} 0 ${-len}C${-w} ${-len * 0.72} ${-w} ${-len * 0.28} 0 0Z`;
const rot = [0, 60, 120, 180, 240, 300];
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-256 -256 512 512" width="512" height="512">
  <circle r="250" fill="#1b2d57"/><circle r="230" fill="#e2ae6b"/><circle r="206" fill="none" stroke="#5a3214" stroke-width="8" stroke-dasharray="22 14"/>
  <circle r="188" fill="#f5f7f6"/>
  ${rot.map((a) => `<path transform="rotate(${a})" d="${petal(176, 62)}" fill="#c4162e"/><path transform="rotate(${a})" d="M0 -60V-140" stroke="#ff9aa6" stroke-width="7" stroke-linecap="round"/>`).join('')}
  <circle r="34" fill="#ffc21f" stroke="#1b2d57" stroke-width="10"/></svg>`;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
const png = async (size) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{width:${size}px;height:${size}px;display:block}</style>${svg}`);
  return page.screenshot({ omitBackground: true });
};
mkdirSync('build', { recursive: true });
mkdirSync('public', { recursive: true });
writeFileSync('build/icon.png', await png(1024));
writeFileSync('public/icon.png', await png(64));

// Plik .ico złożony z kilku rozmiarów PNG.
const sizes = [16, 24, 32, 48, 64, 128, 256];
const images = [];
for (const s of sizes) images.push(await png(s));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
images.forEach((img, i) => {
  const at = 6 + i * 16;
  head.writeUInt8(sizes[i] % 256, at);
  head.writeUInt8(sizes[i] % 256, at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(img.length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += img.length;
});
writeFileSync('build/icon.ico', Buffer.concat([head, ...images]));
await browser.close();
