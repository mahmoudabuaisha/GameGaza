// يستخرج هندسة الشوارع والمباني حول مسارات المراحل من OpenStreetMap ويحفظها JSON مبسطًا داخل المستودع.
// الاستعمال: npm run map -- shati     (لا تتصل اللعبة بـ OSM أثناء اللعب إطلاقًا)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { gameRoads, len, lineDist, load, network, r1, simplify } from './osm.mjs';

const id = process.argv[2] ?? 'rimal', src = load(id), { cfg, raw, ways, edges, coast } = src, { Roads } = await gameRoads(), whole = network(src);
const ROAD_REACH = 115, BUILDING_REACH = cfg.widths ? 95 : 125; // المخيمات مكتظة، فيكفيها مدى أقصر
const corridors = [];
for (const f of readdirSync('src/data/levels')) {
  const L = JSON.parse(readFileSync(`src/data/levels/${f}`, 'utf8')); if (L.map !== id) continue;
  corridors.push(new Roads(whole, L.closed).trip(L.depot, L.stops.map((s) => s.at)).path.pts);
  if (L.closed?.length) corridors.push(new Roads(whole).trip(L.depot, L.stops.map((s) => s.at)).path.pts); // الطريق المغلق يبقى مرئيًا
}
const near = (p, r) => corridors.some((c) => lineDist(p, c) < r);

const nodeIdx = new Map(), nodes = [], names = [], out = [];
const addNode = (key, p) => { if (!nodeIdx.has(key)) { nodeIdx.set(key, nodes.length); nodes.push(p.map(r1)); } return nodeIdx.get(key); };
let cut = 0;
for (const e of edges) {
  // تقسيم كل 8 أمتار ثم قصّ ما هو خارج الممر
  const line = e.ids.map((r) => raw.get(r)), dense = [{ p: line[0], key: e.ids[0] }];
  for (let i = 1; i < line.length; i++) {
    const n = Math.max(1, Math.ceil(Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) / 8));
    for (let k = 1; k <= n; k++) dense.push({ p: [line[i - 1][0] + ((line[i][0] - line[i - 1][0]) * k) / n, line[i - 1][1] + ((line[i][1] - line[i - 1][1]) * k) / n], key: k === n ? e.ids[i] : null });
  }
  let run = [];
  const flush = () => {
    if (run.length > 2 || (run.length === 2 && run[0].key && run[1].key)) {
      const pts = simplify(run.map((q) => q.p), 0.5);
      let n = names.indexOf(e.name); if (n < 0) { n = names.length; names.push(e.name); }
      const a = addNode(run[0].key ?? `c${cut++}`, run[0].p), b = addNode(run.at(-1).key ?? `c${cut++}`, run.at(-1).p);
      out.push([a, b, e.cls, e.oneway ? 1 : 0, n, pts.slice(1, -1).flat().map(r1)]);
    }
    run = [];
  };
  for (const q of dense) { if (near(q.p, ROAD_REACH)) run.push(q); else flush(); }
  flush();
}
const buildings = [];
for (const w of ways) {
  if (!w.tags.building || w.refs.length < 4) continue;
  const p = w.refs.slice(0, -1).map((r) => raw.get(r)), c = [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
  if (!near(c, BUILDING_REACH)) continue;
  const k = Math.floor(p.length / 2), poly = [...simplify(p.slice(0, k + 1), 0.8).slice(0, -1), ...simplify([...p.slice(k), p[0]], 0.8).slice(0, -1)];
  let area = 0; poly.forEach((q, i) => { const n = poly[(i + 1) % poly.length]; area += q[0] * n[1] - n[0] * q[1]; });
  if (poly.length < 3 || Math.abs(area / 2) < 40) continue;
  if (area < 0) poly.reverse();
  buildings.push([Math.min(12, parseInt(w.tags['building:levels'] ?? '0', 10) || 0), poly.flat().map(r1)]);
}
const shore = simplify(coast, 1.5).flat().map(r1), data = { attribution: '© OpenStreetMap contributors, ODbL 1.0', origin: src.origin, names, nodes, edges: out, buildings, ...(cfg.widths && { widths: cfg.widths }), ...(cfg.surface && { surface: cfg.surface }), ...(shore.length && { coast: shore }) };
const text = JSON.stringify(data); writeFileSync(`src/data/maps/${id}.json`, text);
console.log(id, { nodes: nodes.length, edges: out.length, buildings: buildings.length, kb: Math.round(text.length / 1024), corridors: corridors.map((c) => Math.round(len(c))) });
