// لقطة سريعة لحالة معيّنة: node tests/e2e/snap.mjs <حالة> <عرض> <ارتفاع> [ثواني قيادة]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [state = 'menu', w = '1440', h = '900', sec = '0', extra = ''] = process.argv.slice(2);
mkdirSync('tests/e2e/shots', { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 1000 });
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.log(m.type(), m.text().slice(0, 900)));
p.on('pageerror', (e) => console.log('pageerror', e.stack));
await p.addInitScript((q) => localStorage.setItem('be-human-aid', JSON.stringify({ settings: { quality: q } })), process.env.Q ?? 'high');
const t0 = Date.now(); await p.goto(process.env.URL ?? 'http://localhost:5173/play/?dev');
await p.waitForFunction(() => window.__aid || document.querySelector('.fatal'), null, { timeout: 120000 }); console.log('ready ms', Date.now() - t0);
await p.evaluate(([state, sec, extra]) => {
  const { game: g, run } = window.__aid;
  if (state === 'menu') return; g.toPaper(); if (state === 'paper') return; g.toLoading(); if (state === 'loading') { if (extra === 'auto') g.arrange(); return; } g.arrange(); g.startDrive();
  if (state === 'drive') { run(+sec); if (extra === 'cockpit') g.toggleCamera(); }
  if (state === 'serve') { run(400); for (let i = 0; i < 160; i++) g.step(); }
  if (state === 'report') while (g.state !== 'report') { if (g.state === 'drive' && run(400) !== 'serve') throw new Error('لم يصل'); g.step(); if (g.family) g.give(g.family.want); }
}, [state, sec, extra]);
if (['settings', 'about', 'pause'].includes(extra)) await p.evaluate((x) => (x === 'pause' ? window.__aid.game.togglePause() : document.querySelector(`[data-a=${x}]`).click()), extra);
if (extra === 'clean') await p.addStyleTag({ content: '#ui{visibility:hidden!important}#ui *{visibility:hidden!important}' });
const n = await p.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n < 14 ? requestAnimationFrame(f) : r(0)); f(); })); void n;
console.log(await p.evaluate(() => JSON.stringify({ ...window.__aid.game.stats, state: window.__aid.game.state, v: window.__aid.game.body.v, trust: window.__aid.game.trust, sec: window.__aid.game.seconds })));
await p.screenshot({ path: `tests/e2e/shots/${state}${extra}-${w}x${h}.png`, timeout: 120000 });
await b.close();
