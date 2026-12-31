// أنظمة المرحلة الثالثة من الواجهة الحقيقية: الكراج والشراء، وتصدير الحفظ واستيراده، والمهمات الثماني، والرحلة التكميلية.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const out = 'tests/e2e/shots'; mkdirSync(out, { recursive: true });
let url = process.env.URL, server;
if (!url) { server = spawn('npx', ['vite', 'preview', '--port', '4198', '--strictPort'], { stdio: 'ignore', detached: true }); url = 'http://localhost:4198/play/'; for (let i = 0; i < 40; i++) { try { if ((await fetch(url)).ok) break; } catch { await new Promise((r) => setTimeout(r, 250)); } } }
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const KEY = 'be-human-aid', one = { stars: 2, best: 80 };
async function page(w, h, save) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage(), errors = []; p.setDefaultTimeout(60000);
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); }); p.on('pageerror', (e) => errors.push(String(e.stack)));
  // الرسم موقوف هنا: الفحص على المنطق والواجهة، واللقطات في level1 و snap
  await p.addInitScript(([k, s]) => { window.__hold = true; if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [KEY, JSON.stringify({ version: 3, settings: { quality: 'low' }, ...save })]);
  await p.goto(`${url}?dev`); await p.waitForFunction(() => window.__aid);
  return { p, errors, done: async () => { assert.deepEqual(errors, []); await ctx.close(); }, saved: () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY), game: () => p.evaluate(() => ({ state: window.__aid.game.state, v: window.__aid.game.vehicleId, t: window.__aid.game.trailerId })) };
}
/** لا نص مقطوع ولا عنصر خارج الشاشة، وأهداف اللمس 44 بكسل فأكثر. */
const fits = async (p, name) => assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.screen.on *')].filter((e) => e.offsetParent && !e.closest('.sr,svg,.glist') && getComputedStyle(e).position !== 'absolute').filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.left < -1 || b.right > innerWidth + 1 || (e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && !e.children.length) || (e.matches('button,select') && b.height < 43.5)); }).map((e) => `${e.tagName}.${e.className}:${e.textContent.slice(0, 20)}`)), [], name);

async function garage(w, h) {
  const { p, done, saved, game } = await page(w, h, { points: 520, stars: { 'rimal-1': one } });
  await p.click('[data-s=menu] [data-a=garage]'); await fits(p, 'garage');
  await p.click('[data-a=look][data-k=reefer]'); assert.equal((await game()).v, 'reefer'); assert.equal(await p.isDisabled('[data-a=take]'), true, 'شراء دون نقاط كافية');
  await p.click('[data-a=look][data-k=tuktuk]'); await p.click('[data-a=take]'); let s = await saved(); assert.equal(s.points, 340); assert.equal(s.pick.vehicle, 'tuktuk'); assert.deepEqual(s.owned.vehicles, ['pickup', 'tuktuk']);
  await p.click('[data-a=tab][data-k=trailer]'); await p.click('[data-a=look][data-k=tarp]'); await p.click('[data-a=take]'); await fits(p, 'trailers');
  await p.click('[data-a=tab][data-k=upgrade]'); await p.click('[data-a=upgrade][data-k=brakes]'); await p.click('[data-a=upgrade][data-k=brakes]'); await fits(p, 'upgrades');
  s = await saved(); assert.equal(s.points, 20); assert.equal(s.upgrades.brakes, 2); assert.equal(await p.isDisabled('[data-a=upgrade][data-k=tyres]'), true);
  // المعاينة لا تغيّر الاختيار
  await p.click('[data-a=tab][data-k=vehicle]'); await p.click('[data-a=look][data-k=truck]'); await p.click('#garage [data-a=menu]'); assert.equal((await game()).v, 'tuktuk');
  // السائقة، ثم تصدير، ثم خسارة الحفظ، ثم استيراد
  await p.click('[data-a=settings]'); await p.click('label:has([name=driver][value=woman])'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=export]')]); const file = await d.path(); assert.equal(JSON.parse(readFileSync(file, 'utf8')).settings.driver, 'woman');
  const bad = `${out}/bad-${w}.json`; writeFileSync(bad, '{"points":999}'); await p.setInputFiles('#imp', bad); await p.waitForFunction(() => document.querySelector('#impmsg').textContent.includes('مش نسخة')); assert.equal(await p.locator('[data-a=replace]').count(), 0);
  await p.evaluate((k) => localStorage.setItem(k, '{"version":3,"settings":{"quality":"low"}}'), KEY); await p.reload(); await p.waitForFunction(() => window.__aid); assert.equal((await saved()).points ?? 0, 0);
  await p.click('[data-a=settings]'); await p.setInputFiles('#imp', { name: 's.json', mimeType: 'application/json', buffer: readFileSync(file) }); await Promise.all([p.waitForNavigation(), p.click('[data-a=replace]')]); await p.waitForFunction(() => window.__aid);
  s = await saved(); assert.equal(s.points, 20); assert.equal(s.pick.trailer, 'tarp'); assert.equal((await game()).v, 'tuktuk'); await done(); return `garage ${w}x${h}`;
}
async function missions(w, h, ids) {
  const { p, done, saved } = await page(w, h, { stars: Object.fromEntries(['rimal', 'shati', 'nasr', 'shujaiya', 'jabalia', 'nuseirat', 'zawaida'].flatMap((l) => [1, 2].map((i) => [`${l}-${i}`, { stars: 2, best: 10 }]))) }); const log = [];
  for (const id of ids) {
    await p.evaluate(() => window.__aid.game.toMenu()); await p.click('[data-s=menu] [data-a=book]'); await fits(p, 'book'); const line = Object.entries({ nasr: 'bread', shujaiya: 'flour', jabalia: 'water', nuseirat: 'hot', zawaida: 'veg' }).find(([, q]) => id === `quick-${q}`)?.[0] ?? 'rimal'; if (!(await p.isVisible(`[data-a=mission][data-k=${id}]`))) await p.click(`.lrow[data-k=${line}]`); await p.click(`[data-a=mission][data-k=${id}]`); await p.waitForSelector('[data-s=paper].on'); await fits(p, id);
    await p.click('[data-s=paper] .tape'); await p.waitForSelector('[data-s=loading].on'); await fits(p, id + ' loading'); if (await p.isVisible('#auto')) await p.click('#auto'); await p.click('#go');
    const st = await p.evaluate(() => { const { game: g, run } = window.__aid; for (let n = 0; n < 20000 && !['extra', 'report'].includes(g.state); n++) { if (g.state === 'drive' && run(400) !== 'serve') return 'stuck'; g.step(); if (g.family) document.querySelector(`.p-${g.family.want}`).click(); } return g.state; });
    assert.notEqual(st, 'stuck', id); if (st === 'extra') { await p.waitForSelector('[data-s=extra].on'); await fits(p, id + ' extra'); await p.click('[data-a=extra]'); assert.equal(await p.evaluate(() => window.__aid.run(400)), 'report', `${id}: الرحلة التكميلية`); }
    await p.waitForSelector('[data-s=report].on'); await fits(p, id + ' report'); const s = await saved(); assert.ok(s.stars[id].best > 40, id); log.push(`${id} ${s.stars[id].best}${st === 'extra' ? '+' : ''}`);
  }
  await done(); return log.join('، ');
}
let code = 0;
for (const r of await Promise.allSettled([garage(390, 844), garage(844, 390), missions(390, 844, ['rimal-2', 'rimal-3', 'quick-hot', 'quick-bread']), missions(844, 390, ['quick-veg', 'quick-water', 'quick-gift', 'quick-flour'])])) { if (r.status === 'fulfilled') console.log('✓', r.value); else { code = 1; console.error('✗', r.reason?.stack ?? r.reason); } }
await browser.close(); if (server) process.kill(-server.pid); process.exit(code);
