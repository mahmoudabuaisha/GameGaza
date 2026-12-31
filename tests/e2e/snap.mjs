// لقطة سريعة لحالة معيّنة: node tests/e2e/snap.mjs <حالة> <عرض> <ارتفاع> [ثواني قيادة] [إضافة]
// متغيرات اختيارية: M المهمة، V المركبة، T المقطورة، TAB تبويب الكراج، PTS النقاط، TAG اسم اللقطة
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [state = 'menu', w = '1440', h = '900', sec = '0', extra = ''] = process.argv.slice(2);
mkdirSync('tests/e2e/shots', { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 1000 });
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.log(m.type(), m.text().slice(0, 900)));
p.on('pageerror', (e) => console.log('pageerror', e.stack));
const { M = '', V = 'pickup', T = '', TAB = '', PTS = '500', TAG = '', W = 'man' } = process.env, one = { stars: 2, best: 80 };
await p.addInitScript(([q, V, T, PTS, W]) => localStorage.setItem('be-human-aid', JSON.stringify({ version: 3, points: +PTS, stars: window.name === 'fresh' ? {} : { 'rimal-1': q.one }, owned: { vehicles: ['tuktuk', V], trailers: T ? [T] : [] }, pick: { vehicle: V, trailer: T || 'open' }, settings: { quality: q.q, driver: W } })), [{ q: process.env.Q ?? 'high', one }, V, T, PTS, W]);
const t0 = Date.now(); await p.goto(process.env.URL ?? 'http://localhost:5173/play/?dev');
await p.waitForFunction(() => window.__aid || document.querySelector('.fatal'), null, { timeout: 120000 }); console.log('ready ms', Date.now() - t0);
await p.evaluate(() => { if (window.__aid) window.__aid.game.gov.frame = () => {}; }); // العتاد البرمجي بطيء: نثبّت الجودة حتى تظهر اللقطة كما هي
await p.evaluate(async ([state, sec, extra, M, T, TAB]) => {
  const { game: g, run } = window.__aid; if (M && M !== g.level.id) { await g.open(M); g.toMenu(); } const paper = async () => { await g.toPaper(M || 'rimal-1'); if (T) { g.equip(g.vehicleId, T); g.resetRun(); document.querySelector('#pt').value = T; } };
  if (state === 'book') return g.toBook(); if (state === 'garage') { g.toGarage(); if (TAB) document.querySelector(`[data-a=tab][data-k=${TAB}]`).click(); if (extra) document.querySelector(`[data-a=look][data-k=${extra}]`).click(); return; }
  if (state === 'menu') return; await paper(); if (state === 'paper') return; g.toLoading(); if (state === 'loading') { if (extra === 'auto') g.arrange(); return; } g.arrange(); g.startDrive();
  if (state === 'drive') { run(+sec); if (extra === 'cockpit') g.toggleCamera(); }
  if (state === 'serve') { run(400); for (let i = 0; i < 160; i++) g.step(); }
  if (state === 'extra') { for (const i of g.items.slice(0, 5)) i.health = 0.2; while (g.state !== 'extra') { if (g.state === 'drive' && run(500) !== 'serve') throw new Error('لم يصل'); g.step(); if (g.family) g.give(g.family.want); } if (extra === 'go') { document.querySelector('[data-a=extra]').click(); run(+sec); } }
  if (state === 'report') while (g.state !== 'report') { if (g.state === 'drive' && run(400) !== 'serve') throw new Error('لم يصل'); g.step(); if (g.family) { g.give(g.family.want); } if (g.state === 'extra') g.sendExtra(); }
}, [state, sec, extra, M, T, TAB]);
if (['settings', 'about', 'pause'].includes(extra)) await p.evaluate((x) => (x === 'pause' ? window.__aid.game.togglePause() : document.querySelector(`[data-a=${x}]`).click()), extra);
if (extra === 'clean') await p.addStyleTag({ content: '#ui{visibility:hidden!important}#ui *{visibility:hidden!important}' });
const n = await p.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n < 14 ? requestAnimationFrame(f) : r(0)); f(); })); void n;
console.log(await p.evaluate(() => JSON.stringify({ ...window.__aid.game.stats, state: window.__aid.game.state, v: window.__aid.game.body.v, trust: window.__aid.game.trust, sec: window.__aid.game.seconds })));
await p.screenshot({ path: `tests/e2e/shots/${TAG || state + extra}-${w}x${h}.png`, timeout: 120000 });
await b.close();
