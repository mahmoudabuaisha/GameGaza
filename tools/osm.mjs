// قراءة بيانات OpenStreetMap وتحويلها إلى شبكة شوارع ومبانٍ بالمتر. تستعملها أداتا الخرائط والتخطيط.
import { readFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

const CITY = [5.6, 5.6, 4.4, 3.4], CAMP = [5.2, 4.8, 3.9, 3.4], RURAL = [5.4, 5, 4.4, 3.9];
/** bbox: غرب، جنوب، شرق، شمال. widths نصف عرض كل صنف، وsurface أرضيته: 0 إسفلت، 1 تراب، 2 رمل. */
export const MAPS = {
  rimal: { bbox: [34.44, 31.515, 34.458, 31.53], origin: [34.449, 31.5225], whole: true },
  shati: { bbox: [34.437, 31.527, 34.456, 31.543], widths: CAMP },
  nasr: { bbox: [34.456, 31.527, 34.476, 31.543], widths: CITY },
  shujaiya: { bbox: [34.456, 31.49, 34.476, 31.506], widths: CITY, surface: [0, 0, 0, 1] },
  jabalia: { bbox: [34.488, 31.523, 34.508, 31.54], widths: CAMP, surface: [0, 0, 0, 1] },
  nuseirat: { bbox: [34.384, 31.436, 34.405, 31.452], widths: CITY, surface: [0, 0, 0, 1] },
  zawaida: { bbox: [34.355, 31.421, 34.38, 31.44], widths: RURAL, surface: [0, 0, 1, 1] },
  deir: { bbox: [34.332, 31.408, 34.356, 31.426], widths: CITY, surface: [0, 0, 0, 1] },
  khan: { bbox: [34.29, 31.335, 34.318, 31.357], widths: CITY, surface: [0, 0, 0, 1] },
  mawasi: { bbox: [34.243, 31.335, 34.27, 31.357], widths: RURAL, surface: [0, 0, 2, 2] },
};
const CLASSES = { primary: 0, secondary: 0, tertiary: 1, residential: 2, unclassified: 2, living_street: 2, service: 3, track: 3 };
export const r1 = (v) => Math.round(v * 10) / 10;
export const len = (l) => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0);
export const segDist = (p, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
};
export const lineDist = (p, line) => { let d = Infinity; for (let i = 1; i < line.length; i++) d = Math.min(d, segDist(p, line[i - 1], line[i])); return d; };
export const simplify = (pts, tol) => {
  if (pts.length < 3) return pts;
  let k = 0, m = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = segDist(pts[i], pts[0], pts.at(-1)); if (d > m) { m = d; k = i; } }
  return m <= tol ? [pts[0], pts.at(-1)] : [...simplify(pts.slice(0, k + 1), tol).slice(0, -1), ...simplify(pts.slice(k), tol)];
};

/** يحمّل المنطقة مرة واحدة إلى ‎.osm-cache على أربع قطع، لأن خادم OSM يحدّ حجم الطلب. */
function download(id, [w, s, e, n], whole) {
  mkdirSync('.osm-cache', { recursive: true });
  const mx = (w + e) / 2, my = (s + n) / 2, parts = whole ? [[w, s, e, n]] : [[w, s, mx, my], [mx, s, e, my], [w, my, mx, n], [mx, my, e, n]];
  return parts.map((b, i) => {
    const f = `.osm-cache/${id}.${i + 1}.osm`;
    if (!existsSync(f)) execFileSync('curl', ['-sSf', '-m', '120', '-o', f, `https://api.openstreetmap.org/api/0.6/map?bbox=${b.join(',')}`]);
    return readFileSync(f, 'utf8');
  });
}
export function load(id) {
  const cfg = MAPS[id]; if (!cfg) throw new Error(`خريطة غير معروفة: ${id}`);
  const [w0, s0, e0, n0] = cfg.bbox, origin = cfg.origin ?? [(w0 + e0) / 2, (s0 + n0) / 2], [lon0, lat0] = origin, kx = 111320 * Math.cos((lat0 * Math.PI) / 180);
  const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&apos;|&#39;/g, "'"), raw = new Map(), byId = new Map();
  for (const xml of download(id, cfg.bbox, cfg.whole)) {
    for (const m of xml.matchAll(/<node id="(\d+)"[^>]*? lat="([\d.-]+)" lon="([\d.-]+)"/g)) raw.set(m[1], [(+m[3] - lon0) * kx, -(+m[2] - lat0) * 110900]); // x شرق، z جنوب
    for (const m of xml.matchAll(/<way id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g)) {
      const tags = Object.fromEntries([...m[2].matchAll(/<tag k="([^"]+)" v="([^"]*)"/g)].map((t) => [t[1], unescape(t[2])]));
      const old = byId.get(m[1]), refs = [...m[2].matchAll(/<nd ref="(\d+)"/g)].map((r) => r[1]);
      if (!old || refs.length > old.refs.length) byId.set(m[1], { tags, refs });
    }
  }
  const ways = [...byId.values()].map((w) => ({ tags: w.tags, refs: w.refs.filter((r) => raw.has(r)) }));
  const roads = ways.filter((w) => w.tags.highway in CLASSES && w.refs.length > 1), use = new Map(), edges = [];
  for (const w of roads) w.refs.forEach((r, i) => use.set(r, (use.get(r) ?? 0) + (i === 0 || i === w.refs.length - 1 ? 2 : 1)));
  for (const w of roads) {
    let cur = [w.refs[0]];
    for (let i = 1; i < w.refs.length; i++) {
      cur.push(w.refs[i]);
      if (use.get(w.refs[i]) > 1 || i === w.refs.length - 1) {
        const rev = w.tags.oneway === '-1';
        edges.push({ ids: rev ? cur.reverse() : cur, cls: CLASSES[w.tags.highway], name: /[\u0600-\u06ff]/.test(w.tags.name ?? '') ? w.tags.name : '', oneway: rev || w.tags.oneway === 'yes' || w.tags.junction === 'roundabout' });
        cur = [w.refs[i]];
      }
    }
  }
  const coast = ways.filter((w) => w.tags.natural === 'coastline').map((w) => w.refs.map((r) => raw.get(r))).sort((a, b) => len(b) - len(a))[0] ?? [];
  if (coast.length && coast[0][1] < coast.at(-1)[1]) coast.reverse(); // من الجنوب إلى الشمال
  return { cfg, origin, raw, ways, edges, coast };
}
/** شبكة المنطقة كاملة بصيغة ملف الخريطة، دون مبانٍ. */
export function network({ cfg, origin, raw, edges }) {
  const idx = new Map(), nodes = [], node = (k) => { if (!idx.has(k)) { idx.set(k, nodes.length); nodes.push(raw.get(k).map(r1)); } return idx.get(k); };
  return { attribution: '', origin, names: [''], nodes, buildings: [], widths: cfg.widths, surface: cfg.surface, edges: edges.map((e) => [node(e.ids[0]), node(e.ids.at(-1)), e.cls, e.oneway ? 1 : 0, 0, simplify(e.ids.map((k) => raw.get(k)), 0.5).slice(1, -1).flat().map(r1)]) };
}
/** يحمّل كود الشوارع نفسه الذي تستعمله اللعبة، فتتطابق المسارات تمامًا. */
export async function gameRoads() {
  const dir = mkdtempSync(join(process.cwd(), 'node_modules/.tools-')), file = join(dir, 'roads.mjs');
  try { const b = await rolldown({ input: 'src/world/roads.ts' }); await b.write({ file, format: 'esm' }); await b.close(); return await import(pathToFileURL(file).href); } finally { rmSync(dir, { recursive: true, force: true }); }
}
