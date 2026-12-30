// يستخرج هندسة الشوارع والمباني من OpenStreetMap مرة واحدة ويحفظها JSON مبسطًا داخل المستودع.
// الاستعمال: npm run map -- rimal     (لا تتصل اللعبة بـ OSM أثناء اللعب إطلاقًا)
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const MAPS = {
  rimal: { bbox: [34.44, 31.515, 34.458, 31.53], origin: [34.449, 31.5225] },
};
const ROAD_REACH = 115; // مدى الشوارع المحفوظة حول المسار بالمتر
const BUILDING_REACH = 125;
const CLASSES = { primary: 0, secondary: 0, tertiary: 1, residential: 2, unclassified: 2, living_street: 2, service: 3 };

const id = process.argv[2] ?? 'rimal';
const cfg = MAPS[id];
if (!cfg) throw new Error(`خريطة غير معروفة: ${id}`);
mkdirSync('.osm-cache', { recursive: true });
const cache = `.osm-cache/${id}.osm`;
if (!existsSync(cache)) {
  execFileSync('curl', ['-sSf', '-m', '120', '-o', cache, `https://api.openstreetmap.org/api/0.6/map?bbox=${cfg.bbox.join(',')}`]);
}
const xml = readFileSync(cache, 'utf8');

const [lon0, lat0] = cfg.origin;
const kx = 111320 * Math.cos((lat0 * Math.PI) / 180);
const raw = new Map();
for (const m of xml.matchAll(/<node id="(\d+)"[^>]*? lat="([\d.-]+)" lon="([\d.-]+)"/g))
  raw.set(m[1], [(+m[3] - lon0) * kx, -(+m[2] - lat0) * 110900]); // x شرق، z جنوب

const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&apos;|&#39;/g, "'");
const ways = [];
for (const m of xml.matchAll(/<way [^>]*>([\s\S]*?)<\/way>/g)) {
  const tags = Object.fromEntries([...m[1].matchAll(/<tag k="([^"]+)" v="([^"]*)"/g)].map((t) => [t[1], unescape(t[2])]));
  ways.push({ tags, refs: [...m[1].matchAll(/<nd ref="(\d+)"/g)].map((r) => r[1]).filter((r) => raw.has(r)) });
}

// ---- الشبكة ----
const roads = ways.filter((w) => w.tags.highway in CLASSES && w.refs.length > 1);
const use = new Map();
for (const w of roads) w.refs.forEach((r, i) => use.set(r, (use.get(r) ?? 0) + (i === 0 || i === w.refs.length - 1 ? 2 : 1)));
const edges = [];
for (const w of roads) {
  let cur = [w.refs[0]];
  for (let i = 1; i < w.refs.length; i++) {
    cur.push(w.refs[i]);
    if (use.get(w.refs[i]) > 1 || i === w.refs.length - 1) {
      const rev = w.tags.oneway === '-1';
      edges.push({
        ids: rev ? cur.reverse() : cur,
        cls: CLASSES[w.tags.highway],
        name: /[\u0600-\u06ff]/.test(w.tags.name ?? '') ? w.tags.name : '',
        oneway: rev || w.tags.oneway === 'yes' || w.tags.junction === 'roundabout',
      });
      cur = [w.refs[i]];
    }
  }
}
const segDist = (p, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
};
const lineDist = (p, line) => {
  let d = Infinity;
  for (let i = 1; i < line.length; i++) d = Math.min(d, segDist(p, line[i - 1], line[i]));
  return d;
};
const len = (l) => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0);

// ---- ممر المراحل: أقصر طريق بين نقاط كل مرحلة تستعمل هذه الخريطة ----
function path(a, b) {
  const near = (p) => [...new Set(edges.flatMap((e) => [e.ids[0], e.ids.at(-1)]))].reduce((x, y) => (Math.hypot(raw.get(x)[0] - p[0], raw.get(x)[1] - p[1]) < Math.hypot(raw.get(y)[0] - p[0], raw.get(y)[1] - p[1]) ? x : y));
  const [s, t] = [near(a), near(b)];
  const dist = new Map([[s, 0]]), prev = new Map(), open = new Set([s]);
  while (open.size) {
    const u = [...open].reduce((x, y) => (dist.get(x) < dist.get(y) ? x : y));
    open.delete(u);
    if (u === t) break;
    for (const e of edges) {
      const f = e.ids[0], g = e.ids.at(-1);
      const v = f === u ? g : g === u ? f : null;
      if (!v) continue;
      const pts = e.ids.map((r) => raw.get(r));
      const nd = dist.get(u) + len(pts) * (e.oneway && g === u ? 3 : 1);
      if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); prev.set(v, [u, f === u ? pts : pts.reverse()]); open.add(v); }
    }
  }
  const out = [];
  for (let c = t; prev.has(c); c = prev.get(c)[0]) out.unshift(...prev.get(c)[1]);
  return [a, ...out, b];
}
const corridors = [];
for (const f of readdirSync('src/data/levels')) {
  const L = JSON.parse(readFileSync(`src/data/levels/${f}`, 'utf8'));
  if (L.map !== id) continue;
  const pts = [L.depot, ...L.stops.map((s) => s.at)];
  for (let i = 1; i < pts.length; i++) corridors.push(path(pts[i - 1], pts[i]));
}
const near = (p, r) => corridors.some((c) => lineDist(p, c) < r);

// ---- إخراج ----
const simplify = (pts, tol) => {
  if (pts.length < 3) return pts;
  let k = 0, m = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = segDist(pts[i], pts[0], pts.at(-1)); if (d > m) { m = d; k = i; } }
  return m <= tol ? [pts[0], pts.at(-1)] : [...simplify(pts.slice(0, k + 1), tol).slice(0, -1), ...simplify(pts.slice(k), tol)];
};
const r1 = (v) => Math.round(v * 10) / 10;
const nodeIdx = new Map(), nodes = [], names = [], out = [];
const addNode = (key, p) => { if (!nodeIdx.has(key)) { nodeIdx.set(key, nodes.length); nodes.push(p.map(r1)); } return nodeIdx.get(key); };
let cut = 0;
for (const e of edges) {
  // تقسيم كل 8 أمتار ثم قصّ ما هو خارج الممر
  const src = e.ids.map((r) => raw.get(r));
  const dense = [{ p: src[0], key: e.ids[0] }];
  for (let i = 1; i < src.length; i++) {
    const n = Math.max(1, Math.ceil(Math.hypot(src[i][0] - src[i - 1][0], src[i][1] - src[i - 1][1]) / 8));
    for (let k = 1; k <= n; k++) dense.push({ p: [src[i - 1][0] + ((src[i][0] - src[i - 1][0]) * k) / n, src[i - 1][1] + ((src[i][1] - src[i - 1][1]) * k) / n], key: k === n ? e.ids[i] : null });
  }
  let run = [];
  const flush = () => {
    if (run.length > 2 || (run.length === 2 && run[0].key && run[1].key)) {
      const pts = simplify(run.map((q) => q.p), 0.5);
      let n = names.indexOf(e.name);
      if (n < 0) { n = names.length; names.push(e.name); }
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
  const p = w.refs.slice(0, -1).map((r) => raw.get(r));
  const c = [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
  if (!near(c, BUILDING_REACH)) continue;
  const k = Math.floor(p.length / 2);
  const poly = [...simplify(p.slice(0, k + 1), 0.8).slice(0, -1), ...simplify([...p.slice(k), p[0]], 0.8).slice(0, -1)];
  let area = 0;
  poly.forEach((q, i) => { const n = poly[(i + 1) % poly.length]; area += q[0] * n[1] - n[0] * q[1]; });
  if (poly.length < 3 || Math.abs(area / 2) < 40) continue;
  if (area < 0) poly.reverse();
  buildings.push([Math.min(12, parseInt(w.tags['building:levels'] ?? '0', 10) || 0), poly.flat().map(r1)]);
}
const data = { attribution: '© OpenStreetMap contributors, ODbL 1.0', origin: cfg.origin, names, nodes, edges: out, buildings };
writeFileSync(`src/data/maps/${id}.json`, JSON.stringify(data));
console.log({ nodes: nodes.length, edges: out.length, buildings: buildings.length, km: r1(out.length), corridors: corridors.map((c) => Math.round(len(c))) });
