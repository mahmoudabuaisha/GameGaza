import { weather } from './surface';
import * as THREE from 'three';
import { pick, rng, type Rng } from '../core/math';
import type { MapData, P, Roads } from './roads';
import { farWall, SIGNS, TILE } from './textures';
import type { Theme } from '../data/lines';
import { facadeSkin, SKIN } from './facade';

type RGB = [number, number, number];
/** يجمع رباعيات بإحداثيات أطلس الواجهات، مقسّمة إلى مربعات للقصّ حسب الكاميرا. */
class Quads {
  pos: number[] = []; uv: number[] = []; col: number[] = []; skin: number[] = []; /** كسوة ما يُضاف الآن */ sk = 0;
  tri(a: number[], b: number[], c: number[], ua: P, ub: P, uc: P, ca: RGB, cb = ca, cc = ca) { this.pos.push(...a, ...b, ...c); this.uv.push(...ua, ...ub, ...uc); this.col.push(...ca, ...cb, ...cc); this.skin.push(this.sk, this.sk, this.sk); }
  /** p1→p0 من اليسار لليمين عند النظر من الخارج */
  wall(p1: P, p0: P, y0: number, y1: number, tile: number, c: RGB, base = 1, v1 = 1) {
    const u0 = (tile % 4) / 4 + 0.002, u1 = u0 + 0.246, vt = 1 - Math.floor(tile / 4) / 4 - 0.002, vb = vt - 0.246 * v1;
    const lo: RGB = [c[0] * base, c[1] * base, c[2] * base];
    const A = [p1[0], y0, p1[1]], B = [p0[0], y0, p0[1]], C = [p0[0], y1, p0[1]], D = [p1[0], y1, p1[1]];
    this.tri(A, B, C, [u0, vb], [u1, vb], [u1, vt], lo, lo, c);
    this.tri(A, C, D, [u0, vb], [u1, vt], [u0, vt], lo, c, c);
  }
  /** جدار بلون واحد، لأنقاض بعيدة. */
  skirt(p1: P, p0: P, y: number, c: RGB) { const u: P = [0.012, 0.012], A = [p1[0], 0, p1[1]], B = [p0[0], 0, p0[1]], C = [p0[0], y, p0[1]], D = [p1[0], y, p1[1]]; this.tri(A, B, C, u, u, u, c); this.tri(A, C, D, u, u, u, c); }
  /** جدار واحد بخامة متكررة */
  tiled(p1: P, p0: P, y: number, bays: number, floors: number, c: RGB, o: number) {
    const u0 = (o % 4) / 4, u1 = u0 + bays / 4, v0 = (o >> 2) / 4, v1 = v0 + floors / 4, A = [p1[0], 0, p1[1]], B = [p0[0], 0, p0[1]], C = [p0[0], y, p0[1]], D = [p1[0], y, p1[1]], lo: RGB = [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8];
    this.tri(A, B, C, [u0, v0], [u1, v0], [u1, v1], lo, lo, c); this.tri(A, C, D, [u0, v0], [u1, v1], [u0, v1], lo, c, c);
  }
  /** سقف بلون واحد من نقطة مقصورة في خامة الجدران المتكررة. */
  lid(poly: P[], y: number, c: RGB) {
    for (const t of THREE.ShapeUtils.triangulateShape(poly.map((p) => new THREE.Vector2(p[0], p[1])), [])) {
      const a = poly[t[0]!]!; let b = poly[t[1]!]!, d = poly[t[2]!]!; if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0) [b, d] = [d, b];
      this.tri([a[0], y, a[1]], [b[0], y, b[1]], [d[0], y, d[1]], [0.012, 0.012], [0.012, 0.012], [0.012, 0.012], c);
    }
  }
  flat(poly: P[], y: number, tile: number, c: RGB, up = true) {
    const pts = poly.map((p) => new THREE.Vector2(p[0], p[1])), f = THREE.ShapeUtils.triangulateShape(pts, []);
    const u0 = (tile % 4) / 4 + 0.01, v0 = 1 - (Math.floor(tile / 4) + 1) / 4 + 0.01;
    const [mx, mz] = poly[0]!, w = (p: P): P => [u0 + (Math.abs((p[0] - mx) / 24) % 1) * 0.23, v0 + (Math.abs((p[1] - mz) / 24) % 1) * 0.23];
    for (const t of f) {
      const a = poly[t[0]!]!; let b = poly[t[1]!]!, d = poly[t[2]!]!;
      const cr = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
      if (cr > 0 === up) [b, d] = [d, b];
      this.tri([a[0], y, a[1]], [b[0], y, b[1]], [d[0], y, d[1]], w(a), w(b), w(d), c);
    }
  }
  box(cx: number, cz: number, ax: P, hx: number, hz: number, y0: number, y1: number, c: RGB, tile = TILE.roof as number) {
    const keep = this.sk; this.sk = tile === TILE.lattice ? SKIN.raw : SKIN.cast;
    const n: P = [-ax[1], ax[0]], k = (s: number, t: number): P => [cx + ax[0] * hx * s + n[0] * hz * t, cz + ax[1] * hx * s + n[1] * hz * t];
    const poly = [k(-1, -1), k(1, -1), k(1, 1), k(-1, 1)];
    for (let i = 0; i < 4; i++) this.wall(poly[(i + 1) % 4]!, poly[i]!, y0, y1, tile, c);
    this.flat(poly, y1, tile, c); this.flat(poly, y0, tile, [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55], false); this.sk = keep;
  }
  /** حزام بارز على طول جدار: وجه وسطح وبطن. */
  band(p1: P, p0: P, nx: number, nz: number, y0: number, y1: number, d: number, c: RGB) {
    const keep = this.sk; this.sk = SKIN.cast; const o = (p: P): P => [p[0] + nx * d, p[1] + nz * d], a = o(p1), b = o(p0);
    this.wall(a, b, y0, y1, TILE.roof, c); this.flat([p1, p0, b, a], y1, TILE.roof, c); this.flat([p1, p0, b, a], y0, TILE.roof, [c[0] * 0.5, c[1] * 0.48, c[2] * 0.45], false); this.sk = keep;
  }
  /** بلاطة سقف مائلة: y عند المركز، وميلان على x وz. */
  slab(p: P[], y: number, gx: number, gz: number, th: number, c: RGB) {
    const [cx, cz] = centroid(p), Y = (q: P) => Math.max(-0.05, y + gx * (q[0] - cx) + gz * (q[1] - cz)), from = this.pos.length;
    this.flat(p, 1, TILE.roof, c); for (let i = from; i < this.pos.length; i += 3) this.pos[i + 1] = Y([this.pos[i]!, this.pos[i + 2]!]) + th;
    const low = this.pos.length; this.flat(p, 1, TILE.roof, [c[0] * 0.45, c[1] * 0.43, c[2] * 0.4], false); for (let i = low; i < this.pos.length; i += 3) this.pos[i + 1] = Y([this.pos[i]!, this.pos[i + 2]!]);
    for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!, at = this.pos.length; this.wall(b, a, 0, 1, TILE.roof, [c[0] * 0.8, c[1] * 0.78, c[2] * 0.75], 1, 0.1); for (let k = at; k < this.pos.length; k += 3) this.pos[k + 1] = Y([this.pos[k]!, this.pos[k + 2]!]) + this.pos[k + 1]! * th; }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('skin', new THREE.Float32BufferAttribute(this.skin, 1));
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}

export interface Clear { x: number; z: number; r: number }
export interface RoofSpot { x: number; y: number; z: number; r: number }
export interface Buildings { group: THREE.Group; roofs: RoofSpot[]; rubble: { x: number; z: number; s: number }[]; awnings: { x: number; y: number; z: number; h: number; w: number }[]; polys: P[][]; /** قطع تُركَّب على الواجهات والأسطح */ bits: { kind: 'rail' | 'rebar' | 'ac' | 'pipe'; x: number; y: number; z: number; h: number; s: [number, number, number] }[]; material: THREE.MeshStandardMaterial }

/** دهان الغرف من الداخل، يظهر حين تنكشف الجدران. */
const ROOMS: RGB[] = [[0.62, 0.78, 0.8], [0.88, 0.7, 0.64], [0.72, 0.8, 0.62], [0.92, 0.84, 0.6], [0.85, 0.82, 0.78], [0.74, 0.68, 0.8]];
const PALETTE: Record<Theme['tones'], RGB[]> = {
  city: [[1, 0.97, 0.9], [0.93, 0.87, 0.77], [0.86, 0.83, 0.78], [0.97, 0.9, 0.78], [0.8, 0.77, 0.71], [0.95, 0.86, 0.79], [0.88, 0.89, 0.86]],
  camp: [[0.82, 0.8, 0.76], [0.9, 0.86, 0.78], [0.72, 0.82, 0.84], [0.93, 0.8, 0.7], [0.78, 0.84, 0.74], [0.74, 0.71, 0.67], [0.95, 0.9, 0.74]],
  old: [[0.9, 0.79, 0.62], [0.84, 0.74, 0.6], [0.95, 0.86, 0.7], [0.78, 0.7, 0.6], [0.88, 0.82, 0.74], [0.8, 0.72, 0.62]],
  rural: [[1, 0.95, 0.85], [0.94, 0.86, 0.72], [0.98, 0.98, 0.95], [0.92, 0.8, 0.68], [0.84, 0.86, 0.8]],
};
/** ألوان الدهان: طرش قديم باهت. ونسب الكسوة: حجر، ثم دهان، والباقي قصارة خام. */
const PAINT: Record<Theme['tones'], { stone: number; paint: number; c: RGB[] }> = {
  city: { stone: 0.42, paint: 0.36, c: [[1.02, 0.92, 0.74], [0.98, 0.84, 0.7], [0.86, 0.92, 0.9], [1.04, 1, 0.9], [0.95, 0.8, 0.62], [0.9, 0.9, 0.84]] },
  camp: { stone: 0.06, paint: 0.56, c: [[0.66, 0.84, 0.9], [0.98, 0.8, 0.68], [0.74, 0.9, 0.76], [1, 0.92, 0.66], [0.94, 0.94, 0.9], [0.92, 0.76, 0.74]] },
  old: { stone: 0.34, paint: 0.28, c: [[1, 0.86, 0.64], [0.92, 0.78, 0.6], [0.98, 0.94, 0.82], [0.84, 0.86, 0.78]] },
  rural: { stone: 0.18, paint: 0.52, c: [[1.04, 1.02, 0.96], [1, 0.88, 0.68], [0.8, 0.9, 0.9], [0.98, 0.82, 0.7], [0.88, 0.92, 0.76]] },
};
const STONE: RGB[] = [[1.06, 0.98, 0.84], [1.02, 0.96, 0.88], [1.04, 0.92, 0.76], [0.98, 0.93, 0.84]];
const centroid = (p: P[]): P => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
const area = (p: P[]) => p.reduce((s, q, i) => { const n = p[(i + 1) % p.length]!; return s + q[0] * n[1] - n[0] * q[1]; }, 0) / 2;

/** خامة لمجسّمات الظل: مخفية دائمًا، وتظهر لحظة رسم خريطة الظل فقط. */
export const castOnly = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
export function shadowOnly(r: THREE.WebGLRenderer) { const map = r.shadowMap as unknown as { render(...a: unknown[]): void }, base = map.render; map.render = (...a) => { castOnly.visible = true; base.apply(map, a); castOnly.visible = false; }; }

/** هل يدخل المضلّع في الدائرة؟ بالأضلاع لا بالزوايا وحدها، فالمبنى الطويل قد يقطع الساحة وزواياه بعيدة. */
export function reaches(p: [number, number][], x: number, z: number, r: number) {
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[j]!, b = p[i]!, dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < r) return true;
    if (a[1] > z !== b[1] > z && x < (dx * (z - a[1])) / dz + a[0]) hit = !hit;
  }
  return hit;
}

export function makeBuildings(map: MapData, roads: Roads, clears: Clear[], seed: number, facade: THREE.Texture, signTex: THREE.Texture, detail: boolean, th: Theme, reach: (x: number, z: number) => number, lit: THREE.Texture | null = null, dry: (x: number, z: number) => boolean = () => true, sun = new THREE.Vector3(0.5, 0.7, 0.5)): Buildings {
  const tones = PALETTE[th.tones];
  const r = rng(seed), signQ = new Quads(), farQ = new Map<string, Quads>(), chunks = new Map<string, Quads>(), casts = new Map<string, Quads>(), out: Buildings = { group: new THREE.Group(), roofs: [], rubble: [], awnings: [], polys: [], bits: [], material: null! };
  const chunk = (x: number, z: number) => { const k = `${Math.floor(x / 120)},${Math.floor(z / 120)}`; let c = chunks.get(k); if (!c) chunks.set(k, (c = new Quads())); return c; };
  // مجسّم للظل فقط: جدار واحد لكل ضلع بدل مربع لكل شباك
  const castAt = (x: number, z: number) => { const k = `${Math.floor(x / 120)},${Math.floor(z / 120)}`; let c = casts.get(k); if (!c) casts.set(k, (c = new Quads())); return c; };
  const lites = new Map<string, Quads>(), liteAt = (x: number, z: number) => { const k = `${Math.floor(x / 120)},${Math.floor(z / 120)}`; let c = lites.get(k); if (!c) lites.set(k, (c = new Quads())); return c; };
  const farAt = (x: number, z: number) => { const k = `${Math.floor(x / 260)},${Math.floor(z / 260)}`; let c = farQ.get(k); if (!c) farQ.set(k, (c = new Quads())); return c; };
  const clearOf = (p: P[]) => !clears.some((c) => reaches(p, c.x, c.z, c.r));
  const MARGIN = 3.1;
  for (const b of map.buildings) {
    const flat = b[1] as number[], levels = b[0] as number;
    let poly: P[] = [];
    for (let i = 0; i < flat.length; i += 2) poly.push([flat[i]!, flat[i + 1]!]);
    const a0 = area(poly);
    // إبعاد الواجهات عن الرصيف حتى لا يدخل مبنى في الشارع بعد توسيعه
    for (let pass = 0; pass < 2; pass++) poly = poly.map((p) => {
      const n = roads.nearest(p[0], p[1]);
      if (!n || n.d >= MARGIN) return p;
      const [cx, cz] = centroid(poly), l = Math.hypot(p[0] - n.x, p[1] - n.z);
      const side: P = l > 0.5 ? [(p[0] - n.x) / l, (p[1] - n.z) / l] : [-n.dz, n.dx];
      const flip = side[0] * (cx - n.x) + side[1] * (cz - n.z) < 0 ? -1 : 1;
      return [n.x + side[0] * flip * (n.hw + MARGIN), n.z + side[1] * flip * (n.hw + MARGIN)] as P;
    });
    if (area(poly) < Math.max(34, a0 * 0.35) || !clearOf(poly) || poly.some((q) => !dry(q[0], q[1]))) continue;
    // حافة تعبر شارعًا؟ نتخلى عن المبنى
    if (poly.some((p, i) => { const n = poly[(i + 1) % poly.length]!; for (let t = 0.1; t < 1; t += 0.1) { const m = roads.nearest(p[0] + (n[0] - p[0]) * t, p[1] + (n[1] - p[1]) * t); if (m && m.d < 1.8) return true; } return false; })) continue;
    building(poly, levels, true, reach(...centroid(poly)));
  }
  // حزام مبانٍ بعيدة يملأ الأفق خلف حدود الخريطة
  const xs = roads.nodes.map((n) => n[0]), zs = roads.nodes.map((n) => n[1]);
  for (let x = Math.min(...xs) - 170; x < Math.max(...xs) + 170; x += 25) for (let z = Math.min(...zs) - 170; z < Math.max(...zs) + 170; z += 25) {
    const px = x + r() * 7, pz = z + r() * 7, d = roads.nearest(px, pz, true)!.d;
    if (d < 128 || d > 235 || r() > th.far || !dry(px, pz)) continue;
    const a = 0.78 + (r() - 0.5) * 0.2, hx = 7 + r() * 4, hz = 6 + r() * 4, c = Math.cos(a), s = Math.sin(a);
    if (map.buildings.some((q) => { const f = q[1] as number[]; return Math.hypot(f[0]! - px, f[1]! - pz) < 22; })) continue;
    building(([[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]] as P[]).map(([u, v]) => [px + u * c - v * s, pz + u * s + v * c]), 0, false, 999);
  }

  function building(poly: P[], levels: number, near: boolean, away: number) {
    const back = away > 38;
    const [cx, cz] = centroid(poly), q = chunk(cx, cz), sh = castAt(cx, cz), s = signQ, tone = pick(r, tones), t: RGB = tone.map((v) => v * (0.92 + r() * 0.1)) as RGB;
    const road = roads.nearest(cx, cz)!, main = road.d < 22 && (roads.edges[road.edge]!.cls < 2), A = area(poly);
    let floors = levels || (A < 70 ? 1 + Math.floor(r() * Math.min(3, th.floors[1])) : th.floors[0] + Math.floor(r() * (th.floors[1] + (main ? 1 : 0))));
    if (!near) floors = th.floors[0] + Math.floor(r() * (th.floors[1] + 2));
    out.polys.push(poly);
    const FH = 3.1, kind = r(), PT = PAINT[th.tones], kr = r(), clad = kr < PT.stone ? SKIN.stone : kr < PT.stone + PT.paint ? (r() < 0.4 ? SKIN.dado : SKIN.paint) : SKIN.raw, front: RGB = clad === SKIN.stone ? pick(r, STONE) : clad ? pick(r, PT.c) : t;
    const near2 = near && away < 34, hoods = r() < 0.45, railed = r() < 0.55, bandC: RGB = clad === SKIN.stone ? [1.12, 1.06, 0.95] : [1.02, 0.98, 0.9];
    if (near && kind < th.ruin && A > 60) { // مبنى مهدوم: كومة ركام وبقايا بلاطات
      out.rubble.push({ x: cx, z: cz, s: Math.min(2.2, Math.sqrt(A) / 6.5) });
      const n = 2 + Math.floor(r() * 3), dir = r() * 6.28, lean = 0.07 + r() * 0.17, sink = r() * 6.28; const most = 1.9 / Math.max(...poly.map((v) => Math.hypot(v[0] - cx, v[1] - cz))); // أعلى ارتفاع لطرف البلاطة مهما كبر المبنى
      for (let k = 0; k < n; k++) { const z = 0.84 - k * 0.07, ox = Math.cos(sink) * k * 0.5, oz = Math.sin(sink) * k * 0.5, g = Math.min(lean * (0.5 + k * 0.5), most), d = dir + (r() - 0.5) * 1.5; q.slab(poly.map((v) => [cx + (v[0] - cx) * z + ox, cz + (v[1] - cz) * z + oz] as P), 0.55 + k * 0.5 + r() * 0.12, Math.cos(d) * g, Math.sin(d) * g, 0.24, [0.88, 0.85, 0.8]); }
      { const p = poly.map((v) => [cx + (v[0] - cx) * 0.8, cz + (v[1] - cz) * 0.8] as P), L = liteAt(cx, cz); for (let i = 0; i < p.length; i++) L.skirt(p[(i + 1) % p.length]!, p[i]!, 0.6 + n * 0.5, [0.8, 0.77, 0.72]); L.lid(p, 0.6 + n * 0.5, [0.88, 0.85, 0.8]); }
      sh.flat(poly.map((v) => [cx + (v[0] - cx) * 0.8, cz + (v[1] - cz) * 0.8] as P), 0.6 + n * 0.5, TILE.roof, t);
      if (r() < 0.6) { // زاوية بقيت واقفة
        const i = Math.floor(r() * poly.length), e = poly[i]!, tone2: RGB = pick(r, ROOMS); for (const j of [i - 1, i + 1]) { const o = poly[(j + poly.length) % poly.length]!, L = Math.hypot(o[0] - e[0], o[1] - e[1]), k = Math.min(1, 3.3 / (L || 1)), w: P = [e[0] + (o[0] - e[0]) * k, e[1] + (o[1] - e[1]) * k], h = FH * (1 + Math.floor(r() * 2)); for (let y = 0; y < h; y += FH) { const [a, b] = j < i ? [e, w] : [w, e], top = Math.min(h, y + FH); q.wall(a, b, y, top, r() < 0.5 ? TILE.cracked : TILE.broken, t); q.wall(b, a, y, top, TILE.plain, tone2); } sh.wall(e, w, 0, h, TILE.plain, t); }
      } return;
    }
    if (back) { // بعيد عن مسار المهمة: جدران كاملة بخامة متكررة وسترة وسطح
      const w = farAt(cx, cz), o = Math.floor(r() * 16), H = floors * FH;
      for (let i = 0; i < poly.length; i++) { const p0 = poly[i]!, p1 = poly[(i + 1) % poly.length]!, L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (L < 0.4) continue; w.tiled(p1, p0, H, Math.max(1, Math.round(L / 3.4)), floors, clad ? front : t, o + i); q.wall(p1, p0, H, H + 0.8, TILE.plain, t); }
      liteAt(cx, cz).lid(poly, H + 0.8, t); q.flat(poly, H + 0.25, TILE.roof, t); if (near) out.roofs.push({ x: cx + (poly[0]![0] - cx) * 0.55, y: H + 0.2, z: cz + (poly[0]![1] - cz) * 0.55, r: Math.sqrt(A) / 2 }); return;
    }
    { // النسخة البعيدة: جدار واحد لكل ضلع بعدد الطوابق والشبابيك نفسه. الرقم من الموضع حتى لا يتغير تسلسل العشوائية
      const L = liteAt(cx, cz), H = floors * FH, o = Math.abs(Math.floor(cx * 7 + cz * 3)) % 16;
      for (let i = 0; i < poly.length; i++) { const p0 = poly[i]!, p1 = poly[(i + 1) % poly.length]!, l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (l > 0.4) L.tiled(p1, p0, H + 0.6, Math.max(1, Math.round(l / 3.4)), floors, clad ? front : t, o + i); } L.lid(poly, H + 0.6, t);
    }
    const frame = near && kind < th.ruin + th.bare && floors > 1; // هيكل مكشوف الأعمدة
    const cutFrom = frame ? (r() < 0.45 ? 0 : 1 + Math.floor(r() * (floors - 1))) : floors;
    const top = floors * FH;
    // مبنى فقد زاويته: من طابق معيّن وفوق تنكشف الغرف
    const nb = (i: number) => { const a = poly[i]!, b = poly[(i + 1) % poly.length]!; return Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3.3)); }, N = poly.length;
    let torn: { i: number; prev: number; kp: number; kn: number; from: number } | null = null;
    if (near && !frame && floors > 1 && kind < th.ruin + th.bare + th.torn) { const from = Math.floor(r() * N); for (let k = 0; k < N && !torn; k++) { const i = (from + k) % N, prev = (i + N - 1) % N; if (nb(i) > 1 && nb(prev) > 1) torn = { i, prev, kp: nb(prev) > 3 ? 2 : 1, kn: nb(i) > 3 ? 2 : 1, from: 1 + Math.floor(r() * (floors - 1)) }; } }
    let open = poly;
    if (torn) {
      const on = (i: number, k: number): P => { const a = poly[i]!, b = poly[(i + 1) % N]!, n = nb(i); return [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]; };
      const A2 = on(torn.prev, nb(torn.prev) - torn.kp), B2 = on(torn.i, torn.kn), C2 = poly[torn.i]!, mid: P = [(A2[0] + B2[0]) / 2, (A2[1] + B2[1]) / 2], to = (k: number): P => [mid[0] + (C2[0] - mid[0]) * k, mid[1] + (C2[1] - mid[1]) * k], M2 = to(-0.35);
      const cutPoly = (k: number) => { const p = [...poly]; const j1: P = [(A2[0] + to(k)[0]) / 2 + (r() - 0.5) * 0.7, (A2[1] + to(k)[1]) / 2 + (r() - 0.5) * 0.7]; p.splice(torn!.i, 1, A2, j1, to(k), B2); return p; };
      for (let f = torn.from; f < floors; f++) { const y = f * FH, room = pick(r, ROOMS), shade: RGB = [room[0] * 0.8, room[1] * 0.8, room[2] * 0.8]; q.wall(M2, A2, y, y + FH - 0.24, TILE.plain, room, 0.7); q.wall(B2, M2, y, y + FH - 0.24, TILE.plain, shade, 0.7); slab(cutPoly(-0.1 + r() * 0.6), y - 0.24, y); }
      open = cutPoly(r() * 0.4); slab(open, top - 0.24, top);
      q.slab([A2, to(0.9), B2], torn.from * FH - 1.3, (to(0.9)[0] - mid[0]) * -0.16, (to(0.9)[1] - mid[1]) * -0.16, 0.22, [0.88, 0.85, 0.8]);
      out.rubble.push({ x: C2[0] + (cx - C2[0]) * 0.02, z: C2[1] + (cz - C2[1]) * 0.02, s: 0.42 });
    }
    for (let i = 0; i < poly.length; i++) {
      const p0 = poly[i]!, p1 = poly[(i + 1) % poly.length]!, L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (L < 0.4) continue;
      const nx = (p1[1] - p0[1]) / L, nz = -(p1[0] - p0[0]) / L, mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2;
      const n = near ? roads.nearest(mx + nx * 2, mz + nz * 2) : null;
      const street = !!n && n.d < 7 && (n.x - mx) * nx + (n.z - mz) * nz > 0.6 * Math.hypot(n.x - mx, n.z - mz);
      const skin = street || (clad && r() < 0.3) ? clad : SKIN.raw, W: RGB = skin ? front : t, rough = !street && near && r() < 0.3; // الواجهة وحدها مكسوّة، والجوانب قصارة خام أو طوب
      const shops = street && r() < (main ? 0.85 : 0.35);
      const bays = Math.max(1, Math.round(L / (near ? 3.3 : 6.5))), at = (k: number): P => [p0[0] + ((p1[0] - p0[0]) * k) / bays, p0[1] + ((p1[1] - p0[1]) * k) / bays];
      const blank = !street && L < 7 && r() < 0.35, colBase = pick(r, [TILE.shutter, TILE.curtain, TILE.twin, TILE.curtain] as const);
      // جدار ظهره لخط السير: لا يُرى إلا من بعيد، فتكفيه خامة متكررة
      const hidden = near && !street && !torn && !frame && reach(mx + nx * 3, mz + nz * 3) > reach(mx, mz) + 0.6; if (hidden) farAt(cx, cz).tiled(p1, p0, floors * FH, Math.max(1, Math.round(L / 3.4)), floors, t, i * 5 + Math.floor(r() * 16));
      for (let b = 0; b < (hidden ? 0 : bays); b++) {
        const a = at(b), c = at(b + 1), entry = !shops && street && b === bays >> 1, stair = bays > 2 && b === bays >> 1 && !street && r() < 0.5;
        const gone = torn && ((i === torn.prev && b >= bays - torn.kp) || (i === torn.i && b < torn.kn)) ? torn.from : 99;
        for (let f = 0; f < Math.min(floors, gone); f++) {
          const y0 = f * FH, y1 = y0 + FH;
          if (f >= cutFrom) { // في الهيكل المكشوف يبقى بعض الجدران فقط
            if (r() < 0.32) { const e = y1 - (r() < 0.4 ? 1.7 : 0.22); q.wall(c, a, y0, e, r() < 0.3 ? TILE.blockHole : TILE.block, [0.95, 0.93, 0.9], 0.85); sh.wall(c, a, y0, e, TILE.plain, t); }
            continue;
          }
          let tile: number = TILE.plain;
          const k = r();
          if (f === 0 && shops) tile = k < 0.4 ? TILE.shopA : k < 0.72 ? TILE.shopB : TILE.shopOpen;
          else if (f === 0 && entry) tile = TILE.gate;
          else if (stair) tile = TILE.lattice;
          else if (!blank) tile = k < 0.5 ? colBase : k < 0.62 ? TILE.plain : k < 0.7 ? TILE.curtain : k < 0.78 ? TILE.patched : k < 0.84 ? TILE.cracked : k < 0.88 && f > 0 ? TILE.broken : k < 0.93 ? TILE.shutter : TILE.twin;
          const balcony = near && away < 34 && street && f > 0 && bays > 1 && b % 2 === (i + 1) % 2 && r() < 0.8;
          if (balcony) tile = TILE.door; if (rough && tile === TILE.plain) tile = TILE.block;
          q.sk = skin + r() * 0.98; q.wall(c, a, y0, y1, tile, tile === TILE.block ? [0.95, 0.93, 0.9] : W, f === 0 ? 0.8 : 1); q.sk = 0;
          const glazed = tile === TILE.curtain || tile === TILE.twin || tile === TILE.shutter, dir = Math.atan2(nx, nz);
          if (near2 && detail && glazed && street && hoods) { const u: P = [(c[0] - a[0]) / (L / bays), (c[1] - a[1]) / (L / bays)], hw = ((L / bays) * (tile === TILE.twin ? 0.8 : 0.56)) / 2; q.box((a[0] + c[0]) / 2 + nx * 0.2, (a[1] + c[1]) / 2 + nz * 0.2, u, hw, 0.2, y1 - 0.62, y1 - 0.53, bandC); }
          if (near2 && f > 0 && glazed && r() < (street ? 0.16 : 0.1)) out.bits.push({ kind: 'ac', x: c[0] + (a[0] - c[0]) * 0.1 + nx * 0.02, y: y0 + 0.62, z: c[1] + (a[1] - c[1]) * 0.1 + nz * 0.02, h: dir, s: [1, 1, 1] });
          if (balcony) {
            const ax: P = [(c[0] - a[0]) / (L / bays), (c[1] - a[1]) / (L / bays)], bw = L / bays / 2 - 0.12, d = 0.55, ox = (a[0] + c[0]) / 2 + nx * d, oz = (a[1] + c[1]) / 2 + nz * d, w: RGB = clad ? [front[0] * 1.1, front[1] * 1.1, front[2] * 1.1] : [1, 0.97, 0.9];
            q.box(ox, oz, ax, bw, d, y0 - 0.14, y0 + 0.02, w, TILE.plain); sh.flat([[ox - ax[0] * bw - nx * d, oz - ax[1] * bw - nz * d], [ox + ax[0] * bw - nx * d, oz + ax[1] * bw - nz * d], [ox + ax[0] * bw + nx * d, oz + ax[1] * bw + nz * d], [ox - ax[0] * bw + nx * d, oz - ax[1] * bw + nz * d]], y0 + 0.02, TILE.plain, w); sh.wall([ox + ax[0] * bw + nx * d, oz + ax[1] * bw + nz * d], [ox - ax[0] * bw + nx * d, oz - ax[1] * bw + nz * d], y0 - 0.14, y0 + 0.95, TILE.plain, w);
            if (railed && detail) out.bits.push({ kind: 'rail', x: ox + nx * d, y: y0 + 0.02, z: oz + nz * d, h: Math.atan2(nx, nz), s: [bw * 2, 1, 1] }); else q.box(ox + nx * d, oz + nz * d, ax, bw, 0.05, y0 + 0.02, y0 + 0.95, w, TILE.plain);
            if (detail && !railed) for (const e of [1, -1]) q.box(ox + ax[0] * bw * e, oz + ax[1] * bw * e, [nx, nz], d, 0.05, y0 + 0.02, y0 + 0.95, w, TILE.plain);
            if (detail && r() < 0.4) { // غسيل منشور
              const cols: RGB[] = [[0.75, 0.24, 0.2], [0.25, 0.42, 0.62], [0.95, 0.93, 0.88], [0.86, 0.66, 0.24], [0.33, 0.55, 0.42]];
              for (let e = 0; e < 4; e++) { const u = -bw + 0.35 + e * ((bw * 2 - 0.5) / 4), X = ox + nx * (d + 0.09) + ax[0] * u, Z = oz + nz * (d + 0.09) + ax[1] * u; q.wall([X + ax[0] * 0.42, Z + ax[1] * 0.42], [X, Z], y0 + 0.35 + r() * 0.2, y0 + 1.0, TILE.plain, pick(r, cols)); }
            }
          }
        }
      }
      if (shops) for (let b = 0; b + 1 < bays + 0.5; b += 2) {
        const a = at(b), c = at(Math.min(bays, b + 1.9)), wL = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (wL < 2.4) continue;
        const off = 0.12, id = Math.floor(r() * SIGNS.length), v1 = 1 - id / 8, y = FH - 0.52;
        const A3 = [c[0] + nx * off, y, c[1] + nz * off], B3 = [a[0] + nx * off, y, a[1] + nz * off], hgt = 0.74;
        s.tri(A3, B3, [B3[0]!, y + hgt, B3[2]!], [0, v1 - 0.125], [1, v1 - 0.125], [1, v1], [1, 1, 1]); s.tri(A3, [B3[0]!, y + hgt, B3[2]!], [A3[0]!, y + hgt, A3[2]!], [0, v1 - 0.125], [1, v1], [0, v1], [1, 1, 1]);
        if (r() < 0.6) out.awnings.push({ x: (a[0] + c[0]) / 2 + nx * 0.75, y: FH - 0.62, z: (a[1] + c[1]) / 2 + nz * 0.75, h: Math.atan2(nx, nz), w: wL });
      }
      if (frame) for (let b = 0; b < bays; b++) { const a = at(b); q.box(a[0] - nx * 0.2, a[1] - nz * 0.2, [nx, nz], 0.19, 0.19, cutFrom * FH, top, [1.05, 1.02, 0.95]); sh.wall([a[0] - 0.19, a[1] - 0.19], [a[0] + 0.19, a[1] + 0.19], cutFrom * FH, top, TILE.plain, t); }
      if (cutFrom > 0) sh.wall(p1, p0, 0, cutFrom * FH + (frame ? 0 : 0.85), TILE.plain, t);
      if (near2 && L > 1.5 && !hidden) { // أحزمة الطوابق وماسورة تصريف
        const whole = torn && (i === torn.i || i === torn.prev) ? torn.from : Math.min(cutFrom, floors); for (let f = 1; f <= whole; f++) if (f < floors || frame) q.band(p1, p0, nx, nz, f * FH - 0.16, f * FH + 0.02, 0.07, bandC);
        if (!frame && !torn && r() < 0.55) { const k = 0.35 / L; out.bits.push({ kind: 'pipe', x: p0[0] + (p1[0] - p0[0]) * k + nx * 0.09, y: 0, z: p0[1] + (p1[1] - p0[1]) * k + nz * 0.09, h: Math.atan2(nx, nz), s: [1, top, 1] }); }
      }
      // سترة السطح
      if (!frame) { const pr = 0.85, p0 = torn && i === torn.i ? at(torn.kn) : poly[i]!, p1 = torn && i === torn.prev ? at(bays - torn.kp) : poly[(i + 1) % poly.length]!; q.sk = skin === SKIN.dado ? SKIN.paint : skin; q.wall(p1, p0, top, top + pr, TILE.plain, W); q.sk = 0; if (near2 && !hidden) q.band(p1, p0, nx, nz, top + pr - 0.12, top + pr + 0.03, 0.09, bandC); q.wall([p0[0] - nx * 0.18, p0[1] - nz * 0.18], [p1[0] - nx * 0.18, p1[1] - nz * 0.18], top, top + pr, TILE.plain, [t[0] * 0.8, t[1] * 0.8, t[2] * 0.8]); q.flat([p0, p1, [p1[0] - nx * 0.18, p1[1] - nz * 0.18], [p0[0] - nx * 0.18, p0[1] - nz * 0.18]], top + pr, TILE.roof, t); }
    }
    if (frame) for (let f = Math.max(1, cutFrom); f <= floors; f++) slab(poly, f * FH - 0.24, f * FH);
    else {
      q.flat(open, top + 0.02, TILE.roof, t); sh.flat(open, top + 0.02, TILE.roof, t);
      if (near2 && !torn && r() < 0.5) for (const c of poly.filter((_, i) => i % (poly.length > 6 ? 2 : 1) === 0)) { const dx = cx - c[0], dz = cz - c[1], l = Math.hypot(dx, dz) || 1; out.bits.push({ kind: 'rebar', x: c[0] + (dx / l) * 0.42, y: top, z: c[1] + (dz / l) * 0.42, h: Math.atan2(dx, dz), s: [1, 0.8 + r() * 0.5, 1] }); }
      if (near) {
        if (!torn && A > 80 && r() < 0.6) { const e = poly[1]!, d = Math.hypot(e[0] - poly[0]![0], e[1] - poly[0]![1]) || 1; const v: P = [(e[0] - poly[0]![0]) / d, (e[1] - poly[0]![1]) / d]; q.box(cx, cz, v, 1.7, 1.5, top, top + 2.5, t, r() < 0.5 ? TILE.lattice : TILE.plain); sh.box(cx, cz, v, 1.7, 1.5, top, top + 2.5, t, TILE.plain); }
        out.roofs.push({ x: cx + (poly[0]![0] - cx) * 0.55, y: top, z: cz + (poly[0]![1] - cz) * 0.55, r: Math.sqrt(A) / 2 });
      }
    }
    function slab(p: P[], y0: number, y1: number) { const c: RGB = [1.05, 1.02, 0.95], keep = q.sk; q.sk = SKIN.cast; for (let i = 0; i < p.length; i++) q.wall(p[(i + 1) % p.length]!, p[i]!, y0, y1, TILE.roof, c); q.flat(p, y1, TILE.roof, c); sh.flat(p, y1, TILE.roof, c); q.flat(p, y0, TILE.roof, [0.5, 0.47, 0.43], false); q.sk = keep; }
  }

  const mat = facadeSkin(weather(new THREE.MeshStandardMaterial({ map: facade, vertexColors: true, roughness: 0.94, ...(lit && { emissiveMap: lit, emissive: 0xffffff, emissiveIntensity: 1.1 }) }), { size: 7, amount: 0.62, bump: detail ? 0.026 : 0, dust: 0.5 }), sun, detail), sm = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.75, vertexColors: true });
  for (const q of casts.values()) if (q.pos.length) { const m = new THREE.Mesh(q.geometry(), castOnly); m.castShadow = true; m.matrixAutoUpdate = false; out.group.add(m); }
  out.material = mat;
  const fm = facadeSkin(weather(new THREE.MeshStandardMaterial({ map: farWall(facade), vertexColors: true, roughness: 0.94, ...(lit && { emissiveMap: farWall(lit), emissive: 0xffffff, emissiveIntensity: 1.1 }) }), { size: 7, amount: 0.62, dust: 0.5, bump: 0 }), sun, false, true);
  for (const [k, q] of chunks) if (q.pos.length) {
    const m = new THREE.Mesh(q.geometry(), mat), L = lites.get(k); m.receiveShadow = true; m.matrixAutoUpdate = false; out.group.add(m);
    if (L?.pos.length) { const f = new THREE.Mesh(L.geometry(), fm); f.matrixAutoUpdate = false; f.visible = false; f.userData.twin = true; m.userData.far = f; out.group.add(f); }
  }
  for (const q of farQ.values()) { const m = new THREE.Mesh(q.geometry(), fm); m.receiveShadow = true; m.matrixAutoUpdate = false; out.group.add(m); }
  if (signQ.pos.length) { const m = new THREE.Mesh(signQ.geometry(), sm); m.matrixAutoUpdate = false; out.group.add(m); }
  return out;
}
export type { Rng };
