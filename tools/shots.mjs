// صور صفحة التعريف من اللعبة نفسها، دون واجهة. يحتاج npm run dev:  node tools/shots.mjs [اسم ...]
import { chromium } from 'playwright';
const SHOTS = { // اسم: [مهمة، حالة، ثوانٍ، عرض، ارتفاع]
  hero: ['rimal-1', 'menu', 0, 1600, 1000], load: ['rimal-1', 'load', 0, 960, 720], drive: ['deir-1', 'drive', 24, 960, 720], serve: ['shati-3', 'serve', 0, 960, 720],
  water: ['rimal-1', 'life', 'water', 1200, 750],
  rimal: ['rimal-3', 'lm', 0, 960, 600, [0.5, 5, 3]], shati: ['shati-1', 'lm', 0, 960, 600, [0.55, 4.5, 2]], nasr: ['nasr-2', 'lm', 0], shujaiya: ['shujaiya-1', 'lm', 0, 960, 600, [0.62, 3.2, 6.5]], jabalia: ['jabalia-1', 'lm', 0, 960, 600, [1.15, 6, 8]], nuseirat: ['nuseirat-1', 'lm', 0], zawaida: ['zawaida-1', 'lm', 0, 960, 600, [0.55, 7, 2]], deir: ['deir-2', 'lm', 0], khan: ['khan-1', 'lm', 0], mawasi: ['mawasi-3', 'drive', 24],
};
const want = process.argv.slice(2), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [name, [m, mode, sec, w = 960, h = 600, cam = [1, 6, 4.5]]] of Object.entries(SHOTS)) {
  if (want.length && !want.includes(name)) continue;
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.addInitScript(() => localStorage.setItem('be-human-aid', JSON.stringify({ version: 3, stars: {}, settings: { quality: 'high' } })));
  await p.goto('http://localhost:5173/play/?dev'); await p.waitForFunction(() => window.__aid, null, { timeout: 60000 });
  await p.evaluate(async ([m, mode, sec, cam]) => {
    const { game: g, run } = window.__aid; window.__hold = true; await g.toPaper(m); if (mode === 'menu') { g.toMenu(); } else { g.toLoading(); g.arrange(); if (mode !== 'load') { g.startDrive(); run(mode === 'serve' ? 500 : mode === 'lm' || mode === 'life' ? 1 : sec); if (mode === 'serve') for (let i = 0; i < 200; i++) g.step(); } }
    if (mode !== 'serve') g.camera.clearViewOffset(); g.camera.updateProjectionMatrix(); g.resize = () => {}; if (mode === 'drive') g.chev.scale.set(0, 0, 0); for (let i = 0; i < 9; i++) g.frame(0.016);
    if (mode === 'serve') { const e = g.siteAt(-5.2, 8), t = g.siteAt(-1.6, 0); g.updateCamera = () => {}; g.camera.clearViewOffset(); g.camera.position.set(e.x, 2.5, e.z); g.camera.lookAt(t.x, 1.3, t.z); g.camera.updateMatrixWorld(); g.frame(0); }
    if (mode === 'life') { // محطة حياة يومية من الشارع
      const W = g.world, st = W.stations.find((s) => s.kind === sec), q = W.pose(st.s), l = Math.hypot(q.x - st.x, q.z - st.z), ux = (q.x - st.x) / l, uz = (q.z - st.z) / l; g.updateCamera = () => {}; g.chev.scale.set(0, 0, 0); g.camera.position.set(st.x + ux * 7.5 - uz * 3, 2.6, st.z + uz * 7.5 + ux * 3); g.camera.lookAt(st.x, 1.1, st.z); g.camera.updateMatrixWorld(); W.crowd.update(0.01, st.x, st.z, 85); W.props.update(st.x, st.z, 1); g.frames = 1; g.renderer.render(g.scene, g.camera);
    }
    if (mode === 'lm') { // من الشارع نحو معلم الخط
      const L = g.level.landmark, n = g.world.roads.nearest(L.at[0], L.at[1], true), d = Math.hypot(n.x - L.at[0], n.z - L.at[1]), R = (L.radius * 1.5 + 8) * cam[0], sun = g.world.sun; g.updateCamera = () => {}; g.camera.position.set(L.at[0] + ((n.x - L.at[0]) / d) * R + 6 * cam[0], cam[1], L.at[1] + ((n.z - L.at[1]) / d) * R); g.camera.lookAt(L.at[0], cam[2], L.at[1]); g.camera.updateMatrixWorld();
      g.world.props.update(L.at[0], L.at[1], 1); sun.target.position.set(L.at[0], 0, L.at[1]); sun.position.copy(sun.userData.dir).multiplyScalar(110).add(sun.target.position); sun.target.updateMatrixWorld(); g.world.crowd.update(0.01, L.at[0], L.at[1], 85); g.frames = 1; g.frame(0);
    }
  }, [m, mode, sec, cam]);
  await p.addStyleTag({ content: '#ui{display:none!important}' });
  await p.screenshot({ path: name === 'hero' ? 'public/hero.jpg' : `public/shots/${name}.jpg`, type: 'jpeg', quality: name === 'hero' ? 76 : 70 }); await p.close(); console.log(name);
}
await b.close();
