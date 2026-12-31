// يقترح مواقع خيالية للمخزن والمحطات والمعلم على شبكة حقيقية، ويكتبها في ملفات المراحل.
// شروطه: انعطافات تناسب المقطورة، ووقوف مستقيم بعيد عن التقاطع، ومتسع للشادر، وطريق بديل إذا أُغلق شارع.
// الاستعمال: npm run plan -- shati     (المواصفات في tools/levels.mjs)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { gameRoads, lineDist, load, network } from './osm.mjs';
import { HARD, LINES } from './levels.mjs';

const id = process.argv[2], hard = process.argv[3] === 'hard', base = hard && JSON.parse(readFileSync(`src/data/levels/${id}-1.json`, 'utf8')), spec = hard ? { ...LINES[id], levels: HARD[id] } : LINES[id], src = load(id), net = hard ? JSON.parse(readFileSync(`src/data/maps/${id}.json`, 'utf8')) : network(src), { Roads, Path } = await gameRoads(), roads = new Roads(net);
let seed = (spec.seed ?? 1) * 7919; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, pick = (a) => a[Math.floor(rnd() * a.length)];
const xs = roads.nodes.map((n) => n[0]), zs = roads.nodes.map((n) => n[1]), X = [Math.min(...xs) + (hard ? 40 : 130), Math.max(...xs) - (hard ? 40 : 130)], Z = [Math.min(...zs) + (hard ? 40 : 130), Math.max(...zs) - (hard ? 40 : 130)];
const inside = (p) => p[0] > X[0] && p[0] < X[1] && p[1] > Z[0] && p[1] < Z[1], coastD = (p) => (src.coast.length ? lineDist(p, src.coast) : 1e9);
const blds = src.ways.filter((w) => w.tags.building && w.refs.length > 3).map((w) => { const p = w.refs.map((r) => src.raw.get(r)); return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]; });
const crowd = (p, r) => blds.reduce((n, b) => n + (Math.hypot(b[0] - p[0], b[1] - p[1]) < r ? 1 : 0), 0);

// نقاط مرشحة: منتصف شوارع مستقيمة طولها كافٍ
const spots = [];
for (const [i, e] of roads.edges.entries()) {
  if (e.len < 44 || e.cls > (spec.maxClass ?? 2)) continue; const p = new Path(e.pts);
  for (let s = 22; s <= e.len - 20; s += 10) {
    const a = p.at(s - 16), b = p.at(s), c = p.at(s + 14), q = [b.x, b.z]; if (!inside(q) || a.dx * c.dx + a.dz * c.dz < 0.985) continue;
    const room = (side, d) => { const m = [b.x - b.dz * side * (e.hw + d), b.z + b.dx * side * (e.hw + d)]; return roads.nearest(m[0], m[1], true).d; };
    spots.push({ at: q.map((v) => Math.round(v * 10) / 10), edge: i, cls: e.cls, room: [1, -1].map((k) => Math.min(room(k, 6.6) - 6, room(k, 12) - 9)), dir: [b.dx, b.dz], coast: coastD(q) });
  }
}
const okSide = (path, s, sp) => { const h = path.at(s - 6), k = h.dx * sp.dir[0] + h.dz * sp.dir[1] > 0 ? 0 : 1; return sp.room[k] > -1.5; };
const sharp = (path, a, b) => { let m = 1; for (let s = a; s < b; s += 4) { const p = path.at(s - 7), q = path.at(s + 7); m = Math.min(m, p.dx * q.dx + p.dz * q.dz); } return m; };
/** يفحص رحلة مرشحة، ويرجع مسارها أو null. */
function check(net2, depot, stops, L) {
  // المسافة المباشرة تستبعد أغلب المرشحين قبل حساب الطريق
  let fly = 0, last = depot.at; for (const s of stops) { const d = Math.hypot(s.at[0] - last[0], s.at[1] - last[1]); if (d < 80) return null; fly += d; last = s.at; }
  if (fly > L.trip[1] || fly < L.trip[0] * 0.5) return null;
  let t; try { t = net2.trip(depot.at, stops.map((s) => s.at)); } catch { return null; } // جزء غير متصل من الشبكة
  const { path, stopS, trip } = t; let from = 0;
  if (trip < L.trip[0] || trip > L.trip[1] || path.length - trip < 70) return null;
  for (const s of stopS) { if (s - from < Math.max(110, (L.trip[0] / (L.n ?? stops.length)) * 0.5)) return null; from = s; }
  if (sharp(path, 8, path.length - 60) < -0.1 || sharp(path, 8, 34) < 0.97) return null;
  for (const [i, s] of stopS.entries()) if (sharp(path, s - 20, s + 4) < 0.96 || !okSide(path, s, stops[i]) || path.project(...stops[i].at, s).d > 3) return null;
  if (!okSide(path, 15, depot)) return null;
  if (hard && (path.project(...base.landmark.at).d < base.landmark.radius * 0.6 || stops.some((s) => Math.hypot(s.at[0] - base.landmark.at[0], s.at[1] - base.landmark.at[1]) < base.landmark.radius + 26))) return null;
  // لا يمر المسار من أمام محطة قبل دورها، حتى لا يلتبس على اللاعب
  for (const [i, s] of stopS.entries()) for (let u = 0; u < s - 40; u += 8) { const q = path.at(u); if (Math.hypot(q.x - stops[i].at[0], q.z - stops[i].at[1]) < 16) return null; }
  return t;
}
const t0 = Date.now(); let best = null;
const depots = hard ? [{ at: base.depot, room: [9, 9], dir: [1, 0], coast: 0 }] : spots.filter((s) => (hard ? Math.hypot(s.at[0] - base.depot[0], s.at[1] - base.depot[1]) < 6 : s.cls <= 2) && (!spec.coastDepot || s.coast < spec.coastDepot));
if (!depots.length) throw new Error('لا يوجد مكان للمخزن');
while (Date.now() - t0 < (hard ? 9000 : 25000) && !(best && best.score > (spec.enough ?? 99))) {
  const depot = pick(depots), got = []; let score = 0;
  for (const L of spec.levels) {
    let ok = null;
    const pool = spots.filter((s) => s !== depot && (!L.coast || s.coast < L.coast) && !got.some((g) => g.stops.some((a) => Math.hypot(a.at[0] - s.at[0], a.at[1] - s.at[1]) < 60)));
    for (let k = 0; k < 14 && !ok; k++) {
      // محطة بعد محطة: كل واحدة تُبنى على رحلة سليمة قبلها
      const stops = []; let t = null;
      for (let n = 1; n <= L.stops; n++) {
        const share = n / L.stops, part = { trip: [L.trip[0] * share * 0.85, L.trip[1] * share], n: L.stops }; if (n === L.stops) part.trip = L.trip; t = null;
        for (let j = 0; j < 130 && !t; j++) { const c = pick(pool); if (stops.some((q) => Math.hypot(q.at[0] - c.at[0], q.at[1] - c.at[1]) < 90)) continue; t = check(roads, depot, [...stops, c], part); if (t) stops.push(c); }
        if (!t) break;
      }
      if (!t) continue;
      if (L.closed) { // نغلق شارعًا على الطريق المعتاد، بشرط بديل معقول
        const cand = []; for (let s = 70; s < t.trip - 60; s += 12) { const q = t.path.at(s), n = roads.nearest(q.x, q.z), e = roads.edges[n.edge]; if (e.len > 30 && !cand.some((c) => c[2] === n.edge)) cand.push([Math.round(q.x), Math.round(q.z), n.edge]); }
        for (const c of cand) { const alt = check(new Roads(net, [c]), depot, stops, { ...L, trip: [t.trip * 1.02, t.trip * 2] }); if (alt) { ok = { stops, t: alt, closed: [[c[0], c[1]]] }; break; } }
      } else ok = { stops, t };
    }
    if (!ok) break; got.push(ok); score += 1;
    score += Math.min(0.5, new Set(Array.from({ length: 40 }, (_, i) => { const q = ok.t.path.at((i / 40) * ok.t.trip); return roads.nearest(q.x, q.z).edge; })).size / 40);
  }
  if (got.length < spec.levels.length) continue;
  if (hard) { if (!best || score > best.score) best = { score, depot, got, lm: base.landmark.at }; continue; }
  // المعلم: متسع قريب يُرى من أول الطريق في كل مراحل الخط
  let lm = null;
  for (let k = 0; k < 260; k++) {
    const g = pick(got), s = 45 + rnd() * Math.min(260, g.t.trip - 60), q = g.t.path.at(s), a = rnd() * 6.28, d = spec.landmark.radius + 6 + rnd() * 34, p = [Math.round(q.x + Math.cos(a) * d), Math.round(q.z + Math.sin(a) * d)];
    const free = roads.nearest(p[0], p[1], true).d; if (free < spec.landmark.radius * 0.62 || (src.coast.length && coastD(p) < spec.landmark.radius)) continue;
    if (got.some((o) => o.stops.some((b) => Math.hypot(b.at[0] - p[0], b.at[1] - p[1]) < spec.landmark.radius + 26)) || Math.hypot(depot.at[0] - p[0], depot.at[1] - p[1]) < spec.landmark.radius + 28) continue;
    const seen = got.filter((o) => { let m = 1e9; for (let u = 0; u < Math.min(420, o.t.trip); u += 10) { const w = o.t.path.at(u); m = Math.min(m, Math.hypot(w.x - p[0], w.z - p[1])); } return m < spec.landmark.radius + 46; }).length;
    const v = seen - crowd(p, spec.landmark.radius) * 0.05 - (spec.landmark.coast ? coastD(p) / 60 : 0); if (!lm || v > lm.v) lm = { v, p };
  }
  if (!lm) continue; score += lm.v; if (!best || score > best.score) best = { score, depot, got, lm: lm.p };
}
if (!best) throw new Error(`لم أجد مسارات صالحة لخط ${id}`);
spec.levels.forEach((L, i) => {
  const g = best.got[i], file = `src/data/levels/${L.id}.json`, old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}, n = L.stops, each = Math.floor(L.families / n), who = L.speakers ?? spec.speakers;
  const { key, ...rest } = L; for (const k of ['trip', 'stops', 'coast', 'closed', 'speakers']) delete rest[k]; // شروط البحث لا تُحفظ في المرحلة
  const data = { id: L.id, line: id, map: id, weather: 'clear', vehicle: 'pickup', quick: false, festive: false, mud: 0, puddles: 0, convoy: false, ...rest, parTime: L.parTime ?? old.parTime ?? Math.round(g.t.trip / 4.2), depot: hard ? base.depot : best.depot.at, landmark: { type: spec.landmark.type, at: best.lm, radius: spec.landmark.radius }, closed: g.closed ?? [], stops: g.stops.map((s, k) => ({ at: s.at, families: k < n - 1 ? each : L.families - each * (n - 1), nameKey: `stop.${key ?? L.id.replace('-', '')}.${'abcd'[k]}`, speaker: who[k % who.length] })) };
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
});
console.log(id, best.score.toFixed(2), 'spots', spots.length, best.got.map((g) => `${Math.round(g.t.trip)}م${g.closed ? ' (بديل)' : ''}`).join('، '), 'المعلم', best.lm);
