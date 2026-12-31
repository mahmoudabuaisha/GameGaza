// يولّد أيقونات PNG من public/icon.svg:  node tools/icons.mjs
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
const svg = readFileSync('public/icon.svg', 'utf8'), full = svg.replace('rx="13" ', ''), b = await chromium.launch(), p = await b.newPage(); mkdirSync('public/icons', { recursive: true });
for (const [name, size, s] of [['192', 192, svg], ['512', 512, svg], ['apple-180', 180, full], ['maskable-512', 512, full.replace('<g>', '<g transform="translate(32 33) scale(.72) translate(-32 -31)">')]]) {
  await p.setViewportSize({ width: size, height: size }); await p.setContent(`<body style="margin:0">${s.replace('<svg', '<svg style="display:block" width="100%" height="100%"')}`);
  await p.screenshot({ path: `public/icons/${name}.png`, omitBackground: true });
}
await b.close();
