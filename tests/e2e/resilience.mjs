// ما لا يظهر في اللعب العادي: لوحة المفاتيح وحدها، وتقليل الحركة، وفقدان السياق، وغياب WebGL.
import { chromium } from 'playwright';
const URL_ = process.env.URL ?? 'http://localhost:5173/play/'; let bad = 0; const ok = (v, m) => { console.log(v ? '✓' : '✗', m); if (!v) bad++; };
const gl = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
async function page(b, opt = {}) { const c = await b.newContext({ viewport: { width: 900, height: 600 }, ...opt }), p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); return p; }
const ready = (p) => p.waitForFunction(() => window.__aid, null, { timeout: 60000 });
const state = (p) => p.evaluate(() => document.body.dataset.state);
async function keys() {
  const b = await chromium.launch({ args: gl }), p = await page(b); await p.goto(`${URL_}?dev`); await ready(p);
  await p.evaluate(() => { window.__hold = true; });
  // يصل إلى الزر بـ Tab فقط ثم Enter
  const go = async (sel, key = 'Enter') => { for (let i = 0; i < 80; i++) { if (await p.evaluate((s) => !!document.activeElement?.matches(s), sel)) { const ring = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 || s.boxShadow !== 'none'; }); if (!ring) ok(false, `لا حلقة تركيز على ${sel}`); await p.keyboard.press(key); await p.waitForTimeout(150); return true; } await p.keyboard.press('Tab'); } ok(false, `لا يصل التركيز إلى ${sel}`); return false; };
  await go('.screen.on [data-a=settings]'); ok(await p.evaluate(() => document.querySelector('#dlg').open), 'الإعدادات تفتح بلوحة المفاتيح');
  for (let i = 0; i < 30; i++) await p.keyboard.press('Tab'); ok(await p.evaluate(() => !document.querySelector('#ui')?.querySelector('.screen.on')?.contains(document.activeElement)), 'التركيز لا يهرب خلف النافذة');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150); ok(await p.evaluate(() => !document.querySelector('#dlg').open && document.activeElement?.matches('[data-a=settings]')), 'Esc يغلقها ويرجع التركيز لزرها');
  const seen = [await state(p)];
  await p.evaluate(() => window.__aid.game.toPaper('rimal-1')); await p.waitForFunction(() => document.body.dataset.state === 'paper'); seen.push('paper');
  await go('.screen.on .tape'); await p.waitForFunction(() => document.body.dataset.state !== 'paper'); seen.push(await state(p));
  await go('.screen.on #auto'); await go('.screen.on .tape'); await p.waitForFunction(() => document.body.dataset.state === 'drive', null, { timeout: 5000 }).catch(() => {}); seen.push(await state(p));
  ok(seen.at(-1) === 'drive', `من القائمة إلى الطريق بلا فأرة: ${seen.join(' ← ')}`);
  await p.evaluate(() => { const { game: g, run } = window.__aid; run(400); for (let i = 0; i < 200 && !g.family; i++) g.step(); g.frame(0.016); });
  await p.waitForTimeout(100); const before = await p.evaluate(() => window.__aid.game.family?.name ?? ''); const btn = await p.evaluate(() => [...document.querySelectorAll('.screen.on button')].filter((e) => e.offsetParent).length);
  await p.keyboard.press('Tab'); ok(before && btn > 0 && await p.evaluate(() => document.activeElement?.tagName === 'BUTTON'), 'طرود التوزيع يصلها التركيز'); ok(!p.errs.length, `لا أخطاء ${p.errs}`); await b.close();
}
async function motion() {
  const b = await chromium.launch({ args: gl }), p = await page(b, { reducedMotion: 'reduce' }); await p.goto(`${URL_}?dev`); await ready(p);
  const pos = () => p.evaluate(() => { const g = window.__aid.game; window.__hold = true; for (let i = 0; i < 40; i++) g.frame(0.05); return g.camera.position.toArray().map((v) => v.toFixed(3)).join(); }); await pos(); await pos(); const a = await pos(), c = await pos(); ok(a === c, 'تقليل الحركة: كاميرا القائمة ثابتة');
  ok(await p.evaluate(() => document.getAnimations().every((a) => (a.effect?.getTiming().duration ?? 0) < 1)), 'تقليل الحركة: لا رسوم متحركة في الواجهة'); await b.close();
}
async function lost() {
  const b = await chromium.launch({ args: gl }), p = await page(b); await p.goto(`${URL_}?dev`); await ready(p);
  await p.evaluate(() => window.__aid.game.renderer.getContext().getExtension('WEBGL_lose_context').loseContext()); await p.waitForSelector('.fatal'); ok(await p.locator('.fatal .tape').isVisible(), 'فقدان السياق: رسالة وزر إعادة');
  await Promise.all([p.waitForNavigation(), p.click('.fatal [data-r=low]')]); await ready(p); ok(await p.evaluate(() => JSON.parse(localStorage.getItem('be-human-aid')).settings.quality) === 'low', 'والعودة بجودة خفيفة تعمل'); ok(!p.errs.length, `لا أخطاء ${p.errs}`); await b.close();
}
async function nogl() {
  const b = await chromium.launch(), p = await page(b); await p.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : o.call(this, k, ...a); }; });
  await p.goto(URL_); await p.waitForSelector('.fatal'); ok(/WebGL/.test(await p.innerText('.fatal')) && await p.locator('.fatal .tape').isVisible(), 'دون WebGL: رسالة واضحة وزر إعادة'); ok(!p.errs.length, `لا أخطاء ${p.errs}`); await b.close();
}
/** تمريرات الإخراج تعمل على العالية، وإطفاؤها عند الهبوط لا يكسر الصورة. */
async function look() {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await page(b); await p.addInitScript(() => localStorage.setItem('be-human-aid', JSON.stringify({ version: 3, stars: {}, settings: { quality: 'high' } })));
  await p.goto(`${URL_}?dev`); await ready(p);
  const r = await p.evaluate(async () => { const { game: g, run } = window.__aid; window.__hold = true; await g.toPaper('mawasi-3'); g.toLoading(); g.arrange(); g.startDrive(); run(3);
    const lum = () => { const gl = g.renderer.getContext(), px = new Uint8Array(4 * 64); let n = 0; for (let y = 1; y < 8; y++) { gl.readPixels(0, Math.floor((gl.drawingBufferHeight * y) / 8), 64, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); n += px.reduce((a, c, i) => a + (i % 4 < 3 ? c : 0), 0); } return n / (7 * 64 * 3); };
    g.frame(0.016); g.frame(0.016); const on = g.stats.post, a = lum(); g.dropPost(); g.frame(0.016); return { on, off: g.stats.post, a, b: lum(), err: g.renderer.getContext().getError() }; });
  ok(r.on && !r.off && r.err === 0, 'الإخراج يعمل ثم يُطفأ بلا خطأ'); ok(r.a > 4 && r.b > 4, `والصورة ظاهرة في الحالتين (${r.a.toFixed(0)}، ${r.b.toFixed(0)})`); ok(!p.errs.length, `لا أخطاء ${p.errs}`); await b.close();
}
await Promise.all([keys(), motion(), lost(), nogl(), look()]); console.log(bad ? `${bad} ملاحظات` : '✓ كله سليم'); process.exit(bad ? 1 : 0);
