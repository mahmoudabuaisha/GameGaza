// صور الصفحة الرئيسية من «نعمّرها» نفسها، دون واجهة. يحتاج npm run dev:  node tools/shots.mjs [اسم ...]
// لكل شارع صورتان من نفس المكان: قبل وبعد. وللباقي لحظة من اللعب.
import { chromium } from 'playwright';
const LINES = ['rimal', 'shati', 'nasr', 'shujaiya', 'jabalia', 'nuseirat', 'zawaida', 'deir', 'khan', 'mawasi'];
const ACTS = { dig: ['rimal', 'rubble'], load: ['nasr', 'house'], build: ['deir', 'house'], sheep: ['khan', 'odd'], cake: ['rimal', 'odd'], pigeons: ['nasr', 'odd'], melon: ['nuseirat', 'odd'] };
const want = process.argv.slice(2), on = (n) => !want.length || want.includes(n), street = (done, awning = 0) => ({ left: done ? 0 : 10, done: { rubble: done, house: done, plot: done, odd: done }, windows: done ? [true, true, true, true] : [], trees: done ? [true, true, true] : [], touches: done ? ['lights', 'trees', 'mural', 'tea', 'solar'] : [], awning, evening: false, party: false, before: 'data:image/jpeg;base64,AA' });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function open(line, mine, w, h) {
  const p = await b.newPage({ viewport: { width: w, height: h } }), st = Object.fromEntries(LINES.map((l) => [l, l === line ? mine : street(true)]));
  await p.addInitScript((o) => { localStorage.setItem('nammerha', o); localStorage.setItem('be-human-aid', JSON.stringify({ version: 3, stars: {}, settings: { quality: 'high', taught: true } })); }, JSON.stringify({ v: 2, money: 0, cur: line, firm: ['digger'], trips: 1, kg: 1, st }));
  await p.goto('http://localhost:5173/nammerha/?dev'); await p.waitForFunction(() => window.__aid && document.body.dataset.state === 'street', null, { timeout: 90000 }); await p.evaluate(() => { window.__hold = true; const g = window.__aid.game; g.gov.frame = () => {}; }); await p.addStyleTag({ content: '#ui{display:none!important}' }); return p;
}
/** كاميرا ثابتة: [مكان، هدف] بإحداثيات الشارع أو المقطورة. */
const frame = (p, from) => p.evaluate((from) => {
  const g = window.__aid.game, V = g.camera.position.constructor, set = (e, t) => { g.camera.clearViewOffset(); g.camera.fov = 50; g.camera.updateProjectionMatrix(); g.camera.position.copy(e); g.camera.lookAt(t); g.camera.updateMatrixWorld(); }; g.resize = () => {}; g.chev.visible = false;
  if (from === 'street') { g.rig.group.visible = g.abu.visible = false; const [e, t] = g.street.eye('all', false); g.updateCamera = () => set(e, t); }
  else if (from === 'trailer') { g.rig.group.updateMatrixWorld(true); const T = g.rig.trailer; g.updateCamera = () => set(T.localToWorld(new V(3.9, 3.1, -4.9)), T.localToWorld(new V(-0.1, 0.75, -1.5))); }
  for (let i = 0; i < 8; i++) { g.chev.visible = false; g.frame(0.016); }
}, from);
const save = async (p, path, quality) => { await p.screenshot({ path, type: 'jpeg', quality }); console.log(path); await p.close(); };
for (const l of LINES) for (const done of [false, true]) {
  const n = done ? 'after' : 'before'; if (!on(l)) continue; const hero = l === 'rimal';
  const p = await open(l, street(done, LINES.indexOf(l) % 4), hero ? 1600 : 960, hero ? 1000 : 600); await frame(p, 'street'); if (hero) { await p.screenshot({ path: done ? 'public/hero.jpg' : 'public/hero-before.jpg', type: 'jpeg', quality: 72 }); } await save(p, `public/shots/${l}-${n}.jpg`, hero ? 58 : 68);
}
for (const [name, [l, j]] of Object.entries(ACTS)) {
  if (!on(name)) continue; const s = street(false); if (j !== 'rubble') { s.left = 0; s.done.rubble = true; } if (j === 'odd') { s.done.house = s.done.plot = true; s.windows = [true, true, true, true]; s.trees = [true, true, true]; }
  const p = await open(l, s, 960, 720); await p.evaluate(async ([name, j]) => {
    const { game: g, run } = window.__aid; g.take(j); if (name === 'dig') { run(0.5, false); for (let i = 0; i < 3; i++) { g.drop(); run(1.5, false); } run(0.4, false); return; }
    g.arrange(); if (name === 'load') return; g.startDrive(); if (name === 'build') { while (g.state === 'drive') run(3); run(5.2, false); return; } run(name === 'sheep' ? 9 : 7);
  }, [name, j]);
  if (j === 'odd') await frame(p, 'trailer'); else await p.evaluate(() => { const g = window.__aid.game, c = g.camera.clearViewOffset.bind(g.camera); g.resize = () => {}; for (let i = 0; i < 30; i++) { c(); g.camera.updateProjectionMatrix(); g.frame(g.state === 'reveal' ? 0.001 : 0.03); } });
  await save(p, `public/shots/${name}.jpg`, 70);
}
await b.close();
