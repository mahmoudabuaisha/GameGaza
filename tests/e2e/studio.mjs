// الدرس الأول، ويد التحكم، والإعدادات الجديدة، والصوت المكاني، والجودة الفائقة: على اللعبة الحقيقية
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const url = process.env.URL ?? 'http://localhost:4400/play/', b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }), errors = [];
const open = async (save) => {
  const p = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage(); p.setDefaultTimeout(60000);
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text().slice(0, 600)); }); p.on('pageerror', (e) => errors.push(String(e.stack)));
  await p.addInitScript((s) => { if (s && !localStorage.getItem('be-human-aid')) localStorage.setItem('be-human-aid', JSON.stringify(s)); window.__pad = null; navigator.getGamepads = () => [window.__pad]; window.__mk = (axes, on = {}) => (window.__pad = { connected: true, mapping: 'standard', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ value: on[i] ?? 0, pressed: (on[i] ?? 0) > 0.5 })) }); }, save);
  await p.goto(`${url}?dev`); await p.waitForFunction(() => window.__aid); return p;
};
let code = 0;
try {
  { // الدرس: كل خطوة تنتظر أن يفعلها اللاعب
    const p = await open({ version: 3, settings: { quality: 'low' } });
    const r = await p.evaluate(async () => {
      const { game: g } = window.__aid; window.__hold = true; await g.toPaper('rimal-1'); g.toLoading(); g.arrange(); g.startDrive(); const seen = [g.lesson], say = () => { g.ui.countT = 0; g.frame(0.001); return document.querySelector('#alert').textContent; }, text = [say()];
      const go = (inp, sec) => { g.input.auto = { steer: 0, gas: 0, brake: 0, reverse: 0, ...inp }; for (let i = 0; i < sec * 60; i++) g.step(); seen.push(g.lesson); text.push(say()); };
      go({}, 1); go({ gas: 0.8 }, 3); go({ steer: 1, gas: 0.3 }, 1.2); go({ brake: 1 }, 1); return { seen, text };
    });
    assert.deepEqual(r.seen, [0, 0, 1, 2, 3]); assert.equal(new Set(r.text.slice(1)).size, 4, JSON.stringify(r.text)); assert.ok(r.text.every(Boolean)); console.log('✓ الدرس الأول', r.seen.join('→'));
  }
  { // يد التحكم: من القائمة إلى الطريق دون فأرة، ثم القيادة والكاميرا والإيقاف
    const p = await open({ version: 3, stars: { 'rimal-1': { stars: 2, best: 70 } }, settings: { quality: 'low' } }), tap = async (i) => { await p.evaluate((i) => window.__mk([0, 0, 0, 0], { [i]: 1 }), i); await p.waitForTimeout(260); await p.evaluate(() => window.__mk([0, 0, 0, 0])); await p.waitForTimeout(260); }, state = () => p.evaluate(() => window.__aid.game.state);
    await p.waitForTimeout(400); const f0 = await p.evaluate(() => document.activeElement.dataset.a); await tap(13); assert.notEqual(await p.evaluate(() => document.activeElement.dataset.a), f0); await tap(12); await tap(0); await p.waitForFunction(() => window.__aid.game.state === 'paper'); await p.waitForTimeout(300); await tap(0); await p.waitForFunction(() => window.__aid.game.state === 'loading');
    await p.evaluate(() => window.__aid.game.arrange()); await p.evaluate(() => document.querySelector('#go').focus()); await tap(0); assert.equal(await state(), 'drive');
    const v = await p.evaluate(() => { const g = window.__aid.game; window.__hold = true; window.__mk([0, 0, 0, 0], { 7: 1 }); for (let i = 0; i < 180; i++) g.step(); const v = g.body.v; window.__mk([0.9, 0, 0, 0], { 7: 0.3 }); for (let i = 0; i < 20; i++) g.step(); const s = g.body.steer; window.__mk([0, 0, 0, 0], { 6: 1 }); for (let i = 0; i < 40; i++) g.step(); const w = g.body.v; window.__mk([0, 0, 0, 0]); window.__hold = false; return { v, s, w }; });
    assert.ok(v.v > 4 && v.s < -0.05 && v.w < v.v, JSON.stringify(v)); await tap(3); assert.equal(await p.evaluate(() => window.__aid.game.cockpitView), true); await tap(9); assert.equal(await p.evaluate(() => window.__aid.game.paused), true); await tap(1); assert.equal(await p.evaluate(() => window.__aid.game.paused), false); console.log('✓ يد التحكم', JSON.stringify(v));
  }
  { // الإعدادات تُحفظ وتصل للصوت، والصوت المكاني يعمل طوال مشهد مزدحم
    const p = await open({ version: 3, stars: { 'nasr-1': { stars: 2, best: 70 } }, settings: { quality: 'low' } });
    await p.click('[data-a=settings]'); await p.evaluate(() => { for (const [k, v] of [['musicVol', 30], ['sfxVol', 60], ['steer', 120]]) { const e = document.querySelector(`[data-k=${k}]`); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); } }); await p.click('[data-k=shake]');
    const s = await p.evaluate(() => JSON.parse(localStorage.getItem('be-human-aid')).settings); assert.equal(s.musicVol, 0.3); assert.equal(s.sfxVol, 0.6); assert.equal(s.steer, 1.2); assert.equal(s.shake, false); assert.equal(await p.evaluate(() => window.__aid.game.sound.musicVol), 0.3); await p.click('#dlg [data-a=close]');
    const a = await p.evaluate(async () => {
      const { game: g, run } = window.__aid; window.__hold = true; g.sound.start(); await g.toPaper('nasr-1'); g.toLoading(); g.arrange(); g.startDrive(); let near = 0, bad = 0; for (let i = 0; i < 60; i++) { run(0.5); g.traffic.honks.push({ x: g.body.x + 5, z: g.body.z, kind: 'van' }); g.frame(0.016); near = Math.max(near, g.sound.motors.filter((m) => m.g.gain.value > 0.001).length); if (![g.camera.position.x, g.camera.fov, g.trust].every(Number.isFinite)) bad++; await new Promise((r) => setTimeout(r, 12)); }
      return { ctx: g.sound.ctx.state, near, bad, marks: g.marks.mesh.count, lamps: g.lamps.mesh.count };
    }); assert.equal(a.ctx, 'running'); assert.equal(a.bad, 0); assert.ok(a.near > 0, JSON.stringify(a)); console.log('✓ الإعدادات والصوت', JSON.stringify(a));
  }
  { // الجودة الفائقة تُبنى وتُرسم بلا أخطاء shader
    const p = await open({ version: 3, stars: { 'rimal-1': { stars: 2, best: 70 } }, settings: { quality: 'ultra' } }); const st = await p.evaluate(() => { const g = window.__aid.game; window.__hold = true; g.gov.frame = () => {}; g.frame(0.016); g.frame(0.016); return g.stats; }); assert.equal(st.tier, 'ultra'); assert.equal(st.post, true); console.log('✓ فائقة', JSON.stringify(st));
  }
  assert.deepEqual(errors, []);
} catch (e) { code = 1; console.error('✗', e.stack ?? e); if (errors.length) console.error(errors.join('\n')); }
await b.close(); process.exit(code);
