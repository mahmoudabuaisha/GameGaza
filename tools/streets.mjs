// يختار لكل خط شارع «نعمّرها»: قطعتا أرض متجاورتان على شارع مستقيم، ومخزن قبلهما، وساحة فرز بعدهما. كل المواقع خيالية.
// الاستعمال: node tools/streets.mjs [shati ...]   ويكتب src/build/streets.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { gameRoads } from './osm.mjs';
const { Roads, Path } = await gameRoads(), OUT = 'src/build/streets.json', GAP = 38, all = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['shati', 'nasr', 'shujaiya', 'jabalia', 'nuseirat', 'zawaida', 'deir', 'khan', 'mawasi'];
const round = (p) => p.map((v) => Math.round(v * 10) / 10);
for (const id of ids) {
  const map = JSON.parse(readFileSync(`src/data/maps/${id}.json`, 'utf8')), base = JSON.parse(readFileSync(`src/data/levels/${id}-1.json`, 'utf8')), roads = new Roads(map), lm = base.landmark;
  let seed = 7 + id.length * 31; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648), pick = (a) => a[Math.floor(rnd() * a.length)];
  const coast = map.coast ?? [], coastD = (x, z) => { let m = 1e9; for (let i = 0; i < coast.length; i += 2) m = Math.min(m, Math.hypot(coast[i] - x, coast[i + 1] - z)); return m; };
  /** أقرب شارع آخر إلى نقطة، مقيسًا من حافته. */
  const other = (x, z, own) => { let m = 1e9; roads.edges.forEach((e, i) => { if (i === own) return; for (let k = 1; k < e.pts.length; k++) { const a = e.pts[k - 1], b = e.pts[k], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - e.hw); } }); return m; };
  const lots = [], yards = [], depots = [{ at: base.depot, own: true }];
  roads.edges.forEach((e, i) => {
    for (const rev of [false, true]) {
      const p = new Path(rev ? [...e.pts].reverse() : e.pts), side = (s, d) => { const q = p.at(s - 6); return [q.x - q.dz * (e.hw + d), q.z + q.dx * (e.hw + d)]; };
      for (let s = 30; s < p.length - 18; s += 6) {
        const a = p.at(s - 22), c = p.at(s + 12), q = p.at(s), y = side(s, 12); if (a.dx * c.dx + a.dz * c.dz > 0.985 && other(y[0], y[1], i) > 8 && coastD(...y) > 30) { yards.push({ at: [q.x, q.z], dir: [q.dx, q.dz] }); if (e.cls <= 2) depots.push({ at: [q.x, q.z] }); }
        if (s + GAP + 16 > p.length || e.hw < 3.3 || e.hw > 6.6) continue; const b = p.at(s + GAP), A = side(s, 13), B = side(s + GAP, 13), z = p.at(s + GAP + 12); let dot = 1; for (let u = s - 24; u < s + GAP + 12; u += 6) { const w = p.at(u); dot = Math.min(dot, w.dx * z.dx + w.dz * z.dz); }
        const free = Math.min(other(A[0], A[1], i), other(B[0], B[1], i)); if (dot < 0.992 || free < 11 || coastD(...A) < 34 || coastD(...B) < 34) continue; const far = Math.hypot(lm.at[0] - A[0], lm.at[1] - A[1]); if (far < lm.radius + 30 || Math.hypot(lm.at[0] - B[0], lm.at[1] - B[1]) < lm.radius + 30) continue;
        lots.push({ A: [q.x, q.z], B: [b.x, b.z], dir: [q.dx, q.dz], hw: e.hw, free, far, dot });
      }
    }
  });
  let best = null; const t0 = Date.now(), sharp = (path, a, b) => { let m = 1; for (let s = a; s < b; s += 4) { const p = path.at(s - 7), q = path.at(s + 7); m = Math.min(m, p.dx * q.dx + p.dz * q.dz); } return m; };
  while (lots.length && Date.now() - t0 < 7000) {
    const L = pick(lots), D = rnd() < 0.5 ? depots[0] : pick(depots), Y = pick(yards), fly = Math.hypot(D.at[0] - L.A[0], D.at[1] - L.A[1]), fy = Math.hypot(Y.at[0] - L.B[0], Y.at[1] - L.B[1]); if (fly < 110 || fly > 560 || fy < 75 || fy > 330 || Math.hypot(D.at[0] - Y.at[0], D.at[1] - Y.at[1]) < 60 || Math.hypot(lm.at[0] - Y.at[0], lm.at[1] - Y.at[1]) < lm.radius + 24 || Math.hypot(lm.at[0] - D.at[0], lm.at[1] - D.at[1]) < lm.radius + 24) continue;
    let t; try { t = roads.trip(D.at, [L.A, L.B, Y.at]); } catch { continue; } const { path, stopS: S } = t; if (S[0] < 170 || S[0] > 700 || Math.abs(S[1] - S[0] - GAP) > 2 || S[2] - S[1] < 110 || S[2] - S[1] > 420 || path.length - S[2] < 40) continue;
    const a = path.at(S[0]), y = path.at(S[2]); if (a.dx * L.dir[0] + a.dz * L.dir[1] < 0.95 || y.dx * Y.dir[0] + y.dz * Y.dir[1] < 0.95 || sharp(path, 8, 34) < 0.97 || sharp(path, 8, S[2] - 6) < -0.1 || sharp(path, S[2] - 20, S[2] + 4) < 0.96) continue;
    // الطريق لا يمر أمام محطة قبل دورها، ولا على المعلم نفسه
    if ([L.A, Y.at].some((q, k) => { for (let u = 0; u < (k ? S[2] : S[0]) - 40; u += 8) { const w = path.at(u); if (Math.hypot(w.x - q[0], w.z - q[1]) < 18) return true; } return false; })) continue;
    let seen = 1e9; for (let u = 0; u < S[0]; u += 10) { const w = path.at(u); seen = Math.min(seen, Math.hypot(w.x - lm.at[0], w.z - lm.at[1])); } if (seen < lm.radius * 0.6) continue;
    const score = (L.hw > 4 ? 1 : 0) + Math.min(L.free, 20) / 20 - Math.abs(S[0] - 360) / 400 - Math.abs(S[2] - S[1] - 200) / 500 - Math.min(seen, 200) / 220 - Math.min(L.far, 300) / 500; if (!best || score > best.score) best = { score, D, L, Y, S, seen };
  }
  if (!best) { console.log(id, 'لم أجد', lots.length, yards.length); continue; }
  all[id] = { landmark: lm, depot: round(best.D.at), stops: [round(best.L.A), round(best.L.B), round(best.Y.at)] }; console.log(id, best.score.toFixed(2), 'قطع', lots.length, 'عرض', best.L.hw * 2, 'مسافات', best.S.map(Math.round).join(' '), 'المعلم على', Math.round(best.seen), 'فراغ', best.L.free.toFixed(0));
}
writeFileSync(OUT, `${JSON.stringify(all, null, 1)}\n`);
