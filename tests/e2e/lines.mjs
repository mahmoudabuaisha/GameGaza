// يكمل المهمات الاثنتين والأربعين على كل الخطوط: يختارها من خريطة القطاع، ويقودها السائق الآلي حتى التقرير، ويفشل عند أي خطأ.
// ONLY=hard-fuel,hard-flood لمهمات بعينها. PART=1/4 يشغّل ربع المهمات، فتعمل الأرباع بالتوازي. يحتاج خادمًا جاهزًا (URL) أو npm run build قبله.
import { chromium } from 'playwright';
import { mkdirSync, readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const out = 'tests/e2e/shots'; mkdirSync(out, { recursive: true }); const [part, of] = (process.env.PART ?? '1/1').split('/').map(Number);
const ids = readdirSync('src/data/levels').map((f) => f.slice(0, -5)), only = process.env.ONLY?.split(','), mine = (only ? ids.filter((i) => only.includes(i)) : ids).filter((_, i) => i % of === part - 1);
let url = process.env.URL, server;
if (!url) { const port = 4300 + part; server = spawn('node_modules/.bin/vite', ['preview', '--port', String(port), '--strictPort'], { stdio: 'ignore', detached: true }); url = `http://localhost:${port}/play/`; for (let i = 0; i < 120; i++) { try { if ((await fetch(url)).ok) break; } catch { await new Promise((r) => setTimeout(r, 250)); } } }
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), size = part % 2 ? [390, 844] : [844, 390];
const p = await (await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true })).newPage(), errors = []; p.setDefaultTimeout(40000);
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); }); p.on('pageerror', (e) => errors.push(String(e.stack)));
const frames = (n) => p.evaluate((n) => new Promise((r) => { window.__hold = false; const f = () => (n-- > 0 ? requestAnimationFrame(f) : ((window.__hold = true), r())); f(); }), n);
const cut = () => p.evaluate(() => [...document.querySelectorAll('.screen.on *')].filter((e) => e.offsetParent && !e.closest('.sr,svg') && getComputedStyle(e).position !== 'absolute').filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.left < -1 || b.right > innerWidth + 1 || (e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && !e.children.length)); }).map((e) => e.tagName + '.' + e.className + ':' + e.textContent.slice(0, 20)));
let code = 0;
try {
  await p.addInitScript((ids) => localStorage.setItem('be-human-aid', JSON.stringify({ version: 3, points: 100, stars: Object.fromEntries(ids.filter((i) => !i.startsWith('quick')).map((i) => [i, { stars: 2, best: 10 }])), settings: { quality: 'low' } })), ids);
  await p.goto(`${url}?dev`); await p.waitForFunction(() => window.__aid); await frames(6);
  for (const id of mine) {
    await p.evaluate(() => { const g = window.__aid.game; g.toMenu(); g.toBook(); }); const line = await p.evaluate(async (id) => { for (const b of document.querySelectorAll('#book .lrow')) { document.querySelector(`#book .lrow[data-k=${b.dataset.k}]`).click(); if (document.querySelector(`#book .mrow[data-k=${id}]`)) return b.dataset.k; } return null; }, id);
    assert.ok(line, `${id} ليست على الخريطة`); await frames(2); assert.deepEqual(await cut(), [], `خريطة ${line}`); await p.evaluate((id) => document.querySelector(`#book .mrow[data-k=${id}]`).click(), id);
    await p.waitForFunction((id) => window.__aid.game.state === 'paper' && window.__aid.game.level.id === id, id); await frames(3); assert.deepEqual(await cut(), [], `ورقة ${id}`);
    assert.equal(await p.evaluate(() => { const w = window.__aid.game.world; return w.crowd.people.filter((q) => w.heaps.some((h) => Math.hypot(h.x - q.x, h.z - q.z) < h.r - 0.3)).length; }), 0, `${id}: ناس داخل الركام`);
    const r = await p.evaluate(async () => {
      const { game: g, run } = window.__aid; g.toLoading(); g.arrange(); g.startDrive(); let turns = 0;
      while (g.state !== 'report' && turns++ < 60000) { if (g.state === 'drive') { if (run(420) === 'drive') return { stuck: [g.level.id, g.body.x | 0, g.body.z | 0] }; await 0; } g.step(); if (g.family) g.give(g.family.want); if (g.state === 'extra') g.sendExtra(); }
      return { state: g.state, best: g.save.stars[g.level.id].best, stars: g.save.stars[g.level.id].stars, served: g.served, families: g.level.families, fuel: Math.round(g.fuel), sec: Math.round(g.seconds), par: g.level.parTime };
    });
    assert.equal(r.stuck, undefined, `${id} علقت ${JSON.stringify(r)}`); assert.equal(r.state, 'report'); assert.equal(r.served, r.families); assert.ok(r.best >= 50, `${id} ${r.best}`); await frames(2); assert.deepEqual(await cut(), [], `تقرير ${id}`);
    console.log('✓', id, JSON.stringify(r));
  }
  assert.deepEqual(errors, []);
} catch (e) { code = 1; console.error('✗', e.stack ?? e); if (errors.length) console.error(errors.join('\n')); }
await browser.close(); if (server) try { process.kill(-server.pid); } catch { /* أُغلق */ } process.exit(code);
