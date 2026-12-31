// يكمل المرحلة الأولى من الواجهة الحقيقية على ثلاثة قياسات بالتوازي، ويفشل عند أي خطأ في console.
// يعمل على خادم جاهز (URL) أو يشغّل vite preview بنفسه بعد npm run build.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const out = 'tests/e2e/shots'; mkdirSync(out, { recursive: true });
let url = process.env.URL, server;
if (!url) { server = spawn('npx', ['vite', 'preview', '--port', '4199', '--strictPort'], { stdio: 'ignore', detached: true }); url = 'http://localhost:4199/play/'; for (let i = 0; i < 40; i++) { try { if ((await fetch(url)).ok) break; } catch { await new Promise((r) => setTimeout(r, 250)); } } }
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function play(w, h, touch) {
  const tag = `${w}x${h}`, ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), p = await ctx.newPage(), errors = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); }); p.on('pageerror', (e) => errors.push(String(e.stack)));
  p.setDefaultTimeout(60000);
  const shot = (n) => p.screenshot({ path: `${out}/${n}-${tag}.png` }), click = (s) => (touch ? p.tap(s) : p.click(s)), frames = (n) => p.evaluate((n) => new Promise((r) => { window.__hold = false; const f = () => (n-- > 0 ? requestAnimationFrame(f) : ((window.__hold = true), r())); f(); }), n);
  // الاختبار يوقف الرسم أثناء تسريع المحاكاة ويعيده قبل اللقطات
  const ev = (f, a) => p.evaluate(f, a);
  await p.addInitScript(() => localStorage.setItem('be-human-aid', JSON.stringify({ settings: { quality: 'medium' } })));
  await p.goto(`${url}?dev`); await p.waitForFunction(() => window.__aid); await frames(12);
  await shot('1-menu'); await click('[data-s=menu] .tape'); await frames(14); await shot('2-paper');
  await click('[data-s=paper] .tape'); await frames(12);
  // تحميل يدوي: اختيار شوال ثم نقرة على المقطورة
  await click('.good[data-k=rice]'); const c = await ev(() => window.__aid.game.cellScreen(1, 1)); if (touch) await p.touchscreen.tap(c.x, c.y); else await p.mouse.click(c.x, c.y); await frames(3);
  assert.equal(await ev(() => window.__aid.game.items.filter((i) => i.placed && i.kind === 'rice').length), 1, 'لم يوضع الشوال بالنقر');
  assert.equal(await p.isDisabled('#go'), true); await shot('3-loading'); await click('[data-a=auto]'); await frames(3); await click('#go'); await frames(3);
  // قيادة حقيقية بالمدخلات
  await ev(() => { window.__hold = false; });
  if (touch) { const b = await p.locator('[data-btn=gas]').boundingBox(), s = await ctx.newCDPSession(p), t = { x: b.x + b.width / 2, y: b.y + b.height / 2 }; await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [t] }); await p.waitForFunction(() => window.__aid.game.body.v > 1.5); await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  else { await p.keyboard.down('ArrowUp'); await p.waitForFunction(() => window.__aid.game.body.v > 1.5); await p.keyboard.up('ArrowUp'); }
  for (let leg = 0; leg < 2; leg++) {
    await ev((s) => window.__aid.run(s), leg ? 24 : 34); await frames(8); await shot(`4-drive${leg}`);
    if (!leg) { await click('[data-a=camera]'); await frames(6); await shot('5-cockpit'); await click('[data-a=camera]'); }
    const st = await ev(() => { return window.__aid.run(240); }); assert.equal(st, 'serve', `لم تصل المحطة ${leg + 1}`);
    await ev(() => { while (!window.__aid.game.family) window.__aid.game.step(); }); await frames(10); await shot(`6-serve${leg}`);
    for (let i = 0; i < 6; i++) {
      await ev(() => { let n = 0; while (!window.__aid.game.family && n++ < 400) window.__aid.game.step(); }); await p.waitForSelector('.parcel:not([disabled])');
      const want = await ev(() => window.__aid.game.family.want), k = !leg && i === 1 ? (want === 'small' ? 'large' : 'small') : want; await ev((k) => document.querySelector(`.p-${k}`).click(), k);
      if (!leg && i === 1) { await frames(4); await shot('7-wrong'); }
    }
    await ev(() => { let n = 0; while (window.__aid.game.state === 'serve' && n++ < 600) window.__aid.game.step(); });
  }
  if (await ev(() => window.__aid.game.state) === 'extra') { await frames(4); await click('[data-a=send]'); }
  await p.waitForSelector('[data-s=report].on'); await frames(14); await shot('8-report');
  const r = await ev(() => ({ total: +document.querySelector('.tot b').textContent, served: window.__aid.game.served, correct: window.__aid.game.correct, trust: Math.round(window.__aid.game.trust), sec: Math.round(window.__aid.game.seconds), save: JSON.parse(localStorage.getItem('be-human-aid')).stars['rimal-1'], ...window.__aid.game.stats }));
  assert.equal(r.served, 12); assert.equal(r.correct, 11); assert.ok(r.total >= 50 && r.total <= 100); assert.equal(r.save.best, r.total);
  // لا نص مقطوع ولا عناصر خارج الشاشة في كل الشاشات
  for (const s of ['menu', 'paper', 'loading', 'report']) { await ev((s) => { const g = window.__aid.game; if (s !== 'report') ({ menu: () => g.toMenu(), paper: () => g.toPaper(), loading: () => g.toLoading() })[s](); }, s); const bad = await ev(() => [...document.querySelectorAll('.screen.on *')].filter((e) => e.offsetParent && !e.closest('.sr,svg') && getComputedStyle(e).position !== 'absolute').filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.left < -1 || b.right > innerWidth + 1 || (e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && !e.children.length)); }).map((e) => e.tagName + '.' + e.className + ':' + e.textContent.slice(0, 20))); assert.deepEqual(bad, [], `${s} ${tag}`); }
  assert.deepEqual(errors, []); await ctx.close(); return { tag, ...r };
}
let code = 0;
const only = process.env.SIZE; const sizes = [[390, 844, true], [844, 390, true], [1440, 900, false]].filter((s) => !only || only === `${s[0]}x${s[1]}`);
for (const r of await Promise.allSettled(sizes.map((s) => play(...s)))) { if (r.status === 'fulfilled') console.log('✓', JSON.stringify(r.value)); else { code = 1; console.error('✗', r.reason?.stack ?? r.reason); } }
await browser.close(); if (server) process.kill(-server.pid); process.exit(code);
