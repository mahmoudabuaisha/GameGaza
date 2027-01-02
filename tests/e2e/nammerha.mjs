// يلعب «نعمّرها» كاملة بالأزرار نفسها: ركام، ثم مخبز، ثم ملعب، ثم السهرة. URL=... OUT=مجلد لقطات SIZE=390x844
import { chromium } from 'playwright';
const url = process.env.URL ?? 'http://localhost:5173/', out = process.env.OUT, [w, h] = (process.env.SIZE ?? '1440x900').split('x').map(Number), en = process.env.LANG2 === 'en', errors = [];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900, serviceWorkers: 'block' }), p = await c.newPage();
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|Service Worker/.test(m.text()) && errors.push(m.text().slice(0, 300))); p.on('pageerror', (e) => errors.push(e.stack.slice(0, 400)));
const ok = (v, m) => { if (!v) { console.error('✗', m, errors); process.exit(1); } };
const other = JSON.stringify({ version: 3, stars: { 'rimal-1': { stars: 3, best: 92 } }, points: 184, settings: { quality: process.env.QUALITY ?? 'low', taught: true } });
await p.addInitScript((o) => { if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('be-human-aid', o); } }, other);
await p.goto(`${url}nammerha/?dev${en ? '&lang=en' : ''}`); await p.waitForFunction(() => window.__aid && document.body.dataset.state === 'street', null, { timeout: 90000 });
await p.evaluate(() => { window.__hold = true; });
const draw = (n = 2) => p.evaluate((n) => { const g = window.__aid.game; for (let i = 0; i < n; i++) g.frame(0.05); }, n), run = (s, auto = true) => p.evaluate(([s, auto]) => window.__aid.run(s, auto), [s, auto]), st = () => p.evaluate(() => { const g = window.__aid.game; return { state: g.state, left: g.hara.left, done: g.hara.done, money: g.hara.money, windows: g.hara.windows, trees: g.hara.trees, scooped: g.scooped, bill: g.bill }; });
let n = 0; const shot = async (name, k = 4) => { if (!out) return; await draw(k); await p.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}-${w}x${h}.png` }); };
/** لا نص مقصوص ولا زر أصغر من الإصبع ولا خروج عن الشاشة. */
const fits = async (name) => { const bad = await p.evaluate(() => [...document.querySelectorAll('.screen.on button, dialog[open] button')].filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 20), r.width < 43 || r.height < 43, e.scrollWidth > e.clientWidth + 1, r.left < -1 || r.right > innerWidth + 1]; }).filter((r) => r.slice(1).some(Boolean))); ok(!bad.length, `${name}: ${JSON.stringify(bad)}`); };
const press = async (sel) => { await p.locator(sel).first().click({ timeout: 20000 }); };
const drive = async (name) => { for (let i = 0; i < 90; i++) { const s = await run(4); if (i === 3) await shot(`${name}-drive`); if (s !== 'drive') return s; } ok(false, `${name} لم يصل: ${JSON.stringify(await p.evaluate(() => { const g = window.__aid.game; return [g.body.x, g.body.z, g.distance]; }))}`); };
await shot('street'); await fits('street'); ok((await st()).left === 10, 'البداية');
for (let trip = 1; (await st()).left > 0; trip++) {
  ok(trip < 4, 'رحلات الركام'); await press('[data-a=take][data-k=rubble]'); ok((await st()).state === 'dig', 'الحفر'); await run(0.4, false); if (trip === 1) { await shot('dig'); await fits('dig'); }
  for (let i = 0; i < 7 && (await st()).scooped < (await p.evaluate(() => window.__aid.game.items.length)); i++) { await press('[data-a=drop]'); if (trip === 1 && i === 2) { await run(0.3, false); await shot('scoop', 1); } await run(0.9 + (i % 4) * 0.45, false); } if (trip === 1) await shot('loaded');
  await press('[data-a=haul]'); ok(await drive('rubble') === 'reveal', 'التفريغ'); await run(1.6, false); if (trip === 1) await shot('tip'); await run(4, false); ok((await st()).state === 'report', 'الأجرة'); await shot(`paid-${trip}`); await fits('paid'); await press('[data-a=street]');
}
ok((await st()).done.rubble, 'الأرض نظفت'); await shot('cleared'); await fits('cleared');
for (const j of ['bakery', 'play']) {
  await press(`[data-a=job][data-k=${j}]`).catch(() => {}); if (!(await p.locator(`[data-a=take][data-k=${j}]`).count())) await press(`[data-a=job][data-k=${j}]`); if (j === 'bakery') await press('[data-a=paint][data-k="1"]');
  await press(`[data-a=take][data-k=${j}]`); ok((await st()).state === 'loading', 'التحميل'); await press('[data-a=auto]'); await shot(`${j}-load`); await fits(`${j}-load`); await press('[data-a=drive]'); ok(await drive(j) === 'reveal', 'البناء'); await run(3.4, false); await shot(`${j}-build`); await run(6, false); const s = await st(); ok(s.state === 'report' && s.done[j], 'اكتمل'); console.log(j, JSON.stringify(s.bill), s.windows, s.trees); await shot(`${j}-open`); await fits(`${j}-open`); await press('[data-a=street]');
}
await press('[data-a=tab2][data-k=street]'); const before = (await st()).money; for (const t of ['lights', 'trees', 'mural', 'tea', 'solar']) { const q = p.locator(`[data-a=buy][data-k=${t}]`); if (await q.count() && await q.isEnabled()) await q.click(); } ok((await st()).money < before, 'الشراء'); await shot('touches'); await fits('touches');
await press('[data-a=compare]'); await p.waitForSelector('.ba img'); await p.waitForTimeout(300); await shot('compare', 1); await fits('compare'); await p.keyboard.press('Escape');
await press('[data-a=night]'); await p.waitForFunction(() => document.body.dataset.state === 'street', null, { timeout: 60000 }); await run(0.5, false); await shot('evening'); ok(await p.evaluate(() => window.__aid.game.world.night), 'السهرة');
const saved = await p.evaluate(() => [localStorage.getItem('be-human-aid'), JSON.parse(localStorage.getItem('nammerha-demo'))]); ok(saved[0] === other, 'تقدّم اللعبة الأخرى لم يتغيّر'); ok(saved[1].done.play && saved[1].before.length > 5000, 'الحفظ');
await p.reload(); await p.waitForFunction(() => window.__aid && document.body.dataset.state === 'street', null, { timeout: 90000 }); ok((await st()).done.bakery, 'يكمل بعد إعادة الفتح');
ok(!errors.length, 'console'); console.log('✓ nammerha', `${w}x${h}`, en ? 'en' : 'ar', JSON.stringify((await st()).money)); await b.close();
