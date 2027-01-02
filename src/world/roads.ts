import { clamp } from '../core/math';

/** بيانات الخريطة كما تخرج من tools/fetch-osm.mjs — x شرق، z جنوب، بالمتر. */
export interface MapData {
  attribution: string;
  origin: number[];
  names: string[];
  nodes: number[][];
  /** [عقدة أ، عقدة ب، الصنف، اتجاه واحد، رقم الاسم، نقاط وسطية] */
  edges: (number | number[])[][];
  buildings: (number | number[])[][];
  /** نصف عرض كل صنف من الشوارع، ونوع أرضيته: 0 إسفلت، 1 تراب، 2 رمل */
  widths?: number[]; surface?: number[];
  /** خط الساحل من الجنوب إلى الشمال، والبحر على يساره (الغرب) */
  coast?: number[];
}
export type P = [number, number];
export interface Edge { a: number; b: number; cls: number; oneway: boolean; name: string; pts: P[]; hw: number; len: number; surf: number; closed: boolean }
export interface Near { d: number; hw: number; x: number; z: number; dx: number; dz: number; edge: number }

/** حاجز يقطع طريقًا مغلقًا. */
export interface Barrier { x: number; z: number; dx: number; dz: number; hw: number }
const HALF_WIDTH = [5.6, 5.6, 4.4, 3.4];
/** ما بعد حافة الإسفلت: كتف رملي تُسمح القيادة عليه ببطء، ثم رصيف مغلق. */
export const SHOULDER = 1.1;
const CELL = 24;

export class Roads {
  nodes: P[];
  edges: Edge[];
  private grid = new Map<number, [number, number][]>();
  private adj: number[][];
  barriers: Barrier[] = [];

  constructor(data: MapData, closed: number[][] = []) {
    this.nodes = data.nodes.map((n) => [n[0]!, n[1]!]);
    this.adj = this.nodes.map(() => []);
    this.edges = data.edges.map((e, i) => {
      const [a, b, cls, ow, nm, mid] = e as [number, number, number, number, number, number[]];
      const pts: P[] = [this.nodes[a]!];
      for (let k = 0; k < mid.length; k += 2) pts.push([mid[k]!, mid[k + 1]!]);
      pts.push(this.nodes[b]!);
      this.adj[a]!.push(i);
      this.adj[b]!.push(i);
      let len = 0;
      for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k]![0] - pts[k - 1]![0], pts[k]![1] - pts[k - 1]![1]);
      return { a, b, cls, oneway: !!ow, name: data.names[nm] ?? '', pts, hw: (data.widths ?? HALF_WIDTH)[cls]!, len, surf: data.surface?.[cls] ?? 0, closed: false };
    });
    this.edges.forEach((e, ei) => {
      for (let k = 1; k < e.pts.length; k++) {
        const [x0, z0] = e.pts[k - 1]!, [x1, z1] = e.pts[k]!;
        const r = 14;
        for (let cx = Math.floor((Math.min(x0, x1) - r) / CELL); cx <= Math.floor((Math.max(x0, x1) + r) / CELL); cx++)
          for (let cz = Math.floor((Math.min(z0, z1) - r) / CELL); cz <= Math.floor((Math.max(z0, z1) + r) / CELL); cz++) {
            const key = cx * 4096 + cz;
            const l = this.grid.get(key);
            if (l) l.push([ei, k]);
            else this.grid.set(key, [[ei, k]]);
          }
      }
    });
    for (const c of closed) {
      const i = this.snap([c[0]!, c[1]!]).edge, e = this.edges[i]!; e.closed = true;
      for (const s of e.len > 46 ? [13, e.len - 13] : [e.len / 2]) { const [a, b] = this.slice(i, Math.max(0, s - 1), Math.min(e.len, s + 1)) as [P, P], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; this.barriers.push({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l, hw: e.hw }); }
    }
  }

  /** الرحلة كاملة: المخزن ← المحطات، ثم امتداد يكمله السير. stopS أبعاد المحطات بالمتر. */
  trip(depot: P, stops: P[]): { path: Path; stopS: number[]; trip: number } {
    const legs: P[] = [], pts = [depot, ...stops], stopS: number[] = [];
    for (let i = 1; i < pts.length; i++) {
      const n = legs.length, a = legs[n - 2], b = legs[n - 1], leg = this.route(pts[i - 1]!, pts[i]!, a && b ? [b[0] - a[0], b[1] - a[1]] : undefined);
      legs.push(...(i > 1 ? leg.slice(1) : leg)); stopS.push(new Path(legs).length);
    }
    const n = legs.length, a = legs[n - 2]!, b = legs[n - 1]!; legs.push(...this.runout(b, [b[0] - a[0], b[1] - a[1]], 120).slice(1));
    return { path: new Path(legs), stopS, trip: stopS[stopS.length - 1]! };
  }

  degree(n: number) { return this.adj[n]!.length; }

  /** أقرب نقطة على الشبكة، مقيسة من حافة الطريق (d سالبة داخل الإسفلت). */
  nearest(x: number, z: number, wide = false): Near | null {
    const S = (this.segs ??= this.flat()), n = S.length / 7; let at = -1, bd = Infinity, bt = 0;
    const test = (i: number) => {
      const o = i * 7, ax = S[o]!, az = S[o + 1]!, dx = S[o + 2]!, dz = S[o + 3]!, l2 = S[o + 4]!, hw = S[o + 5]!, t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), ex = x - ax - dx * t, ez = z - az - dz * t;
      if (bd < 1e9 && ex * ex + ez * ez > (bd + hw) * (bd + hw)) return; // أبعد من الأقرب: لا داعي للجذر
      const d = Math.sqrt(ex * ex + ez * ez) - hw; if (d < bd) { bd = d; at = i; bt = t; }
    };
    if (!wide) { const c = this.grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)); if (c) for (const [e, k] of c) test(this.first[e]! + k - 1); }
    if (at < 0) for (const i of this.around(x, z, n)) test(i);
    if (at < 0) return null;
    const o = at * 7, dx = S[o + 2]!, dz = S[o + 3]!, l = Math.sqrt(S[o + 4]!); return { d: bd, hw: S[o + 5]!, x: S[o]! + dx * bt, z: S[o + 1]! + dz * bt, dx: dx / l, dz: dz / l, edge: S[o + 6]! };
  }
  /** المقاطع التي يمكن أن يكون أحدها الأقرب لأي نقطة في خلية: تُحسب مرة لكل خلية، والنتيجة مطابقة لفحص الكل. */
  private zones = new Map<number, number[]>();
  private around(x: number, z: number, n: number): number[] {
    const Z = 24, cx = Math.floor(x / Z), cz = Math.floor(z / Z), key = cx * 65536 + cz, hit = this.zones.get(key); if (hit) return hit;
    const S = this.segs!, mx = (cx + 0.5) * Z, mz = (cz + 0.5) * Z, D = new Float64Array(n); let best = Infinity;
    for (let i = 0; i < n; i++) { const o = i * 7, dx = S[o + 2]!, dz = S[o + 3]!, t = clamp(((mx - S[o]!) * dx + (mz - S[o + 1]!) * dz) / S[o + 4]!, 0, 1), d = Math.hypot(mx - S[o]! - dx * t, mz - S[o + 1]! - dz * t) - S[o + 5]!; D[i] = d; if (d < best) best = d; }
    const out: number[] = []; for (let i = 0; i < n; i++) if (D[i]! <= best + Z * 1.4143) out.push(i); this.zones.set(key, out); return out;
  }
  /** كل المقاطع في مصفوفة واحدة متراصّة: بداية، ومتجه، وطول مربّع، ونصف عرض، ورقم الشارع. */
  private segs: Float64Array | null = null; private first: number[] = [];
  private flat() {
    const out: number[] = []; this.first = []; this.edges.forEach((e, ei) => { this.first.push(out.length / 7); for (let k = 1; k < e.pts.length; k++) { const a = e.pts[k - 1]!, b = e.pts[k]!, dx = b[0] - a[0], dz = b[1] - a[1]; out.push(a[0], a[1], dx, dz, dx * dx + dz * dz || 1, e.hw, ei); } }); return new Float64Array(out);
  }

  /** إزاحة ترجع النقطة إلى المنطقة المسموحة، أو null إذا كانت داخلها. */
  push(x: number, z: number): P | null {
    for (const b of this.barriers) { const u = (x - b.x) * b.dx + (z - b.z) * b.dz, v = (x - b.x) * b.dz - (z - b.z) * b.dx; if (Math.abs(u) < 1.1 && Math.abs(v) < b.hw + 3) { const o = (u < 0 ? -1.1 : 1.1) - u; return [b.dx * o, b.dz * o]; } }
    const n = this.nearest(x, z);
    if (!n || n.d <= SHOULDER) return null;
    const over = n.d - SHOULDER, l = n.d + n.hw || 1;
    return [((n.x - x) / l) * over, ((n.z - z) / l) * over];
  }

  /** أقصر طريق بين نقطتين حرّتين، مع احترام اتجاه الشوارع قدر الإمكان. */
  route(from: P, to: P, leave?: P, arrive?: P): P[] {
    const r = this.search(from, to, leave, arrive);
    if (r.length) return r;
    const q = this.search(from, to, leave); return q.length ? q : this.search(from, to);
  }
  /** leave وarrive اتجاها الانطلاق والوصول: يمنعان الالتفاف في مكانه، وهو صعب بالمقطورة. */
  private search(from: P, to: P, leave?: P, arrive?: P): P[] {
    const s = this.snap(from), t = this.snap(to);
    const along = (edge: number, at: number, d: P) => { const e = this.edges[edge]!, a = this.slice(edge, Math.max(0, at - 1), Math.min(e.len, at + 1)), p = a[0]!, q = a[a.length - 1]!; return (q[0] - p[0]) * d[0] + (q[1] - p[1]) * d[1] >= 0; };
    const out = leave ? along(s.edge, s.s, leave) : null, inn = arrive ? along(t.edge, t.s, arrive) : null;
    const cost = new Map<number, number>(), prev = new Map<number, [number, number]>(), open = new Set<number>(), done = new Set<number>();
    const wrong = 3;
    const seed = (n: number, c: number) => { if (c < (cost.get(n) ?? Infinity)) { cost.set(n, c); open.add(n); } };
    const up = t.s >= s.s;
    if (s.edge === t.edge && (out ?? up) === up && (inn ?? up) === up) return dedupe([s.p, ...this.between(s, t), t.p]);
    const se = this.edges[s.edge]!, te = this.edges[t.edge]!;
    if (out !== false) seed(se.b, se.len - s.s);
    if (out !== true) seed(se.a, s.s * (se.oneway ? wrong : 1));
    while (open.size) {
      let u = -1;
      for (const n of open) if (u < 0 || cost.get(n)! < cost.get(u)!) u = n;
      open.delete(u);
      done.add(u);
      for (const ei of this.adj[u]!) {
        const e = this.edges[ei]!; if (e.closed || (out !== null && ei === s.edge)) continue;
        const v = e.a === u ? e.b : e.a;
        if (done.has(v)) continue;
        const c = cost.get(u)! + e.len * (e.oneway && e.b === u ? wrong : 1);
        if (c < (cost.get(v) ?? Infinity)) { cost.set(v, c); prev.set(v, [u, ei]); open.add(v); }
      }
    }
    const viaA = (inn === false ? Infinity : cost.get(te.a) ?? Infinity) + t.s, viaB = (inn === true ? Infinity : cost.get(te.b) ?? Infinity) + (te.len - t.s) * (te.oneway ? wrong : 1);
    if (!isFinite(Math.min(viaA, viaB))) return [];
    const end = viaA <= viaB ? te.a : te.b;
    const tail = viaA <= viaB ? this.slice(t.edge, 0, t.s) : this.slice(t.edge, te.len, t.s);
    const mid: P[] = [];
    let n = end;
    while (prev.has(n)) {
      const [u, ei] = prev.get(n)!, e = this.edges[ei]!;
      mid.unshift(...(e.a === u ? e.pts : [...e.pts].reverse()));
      n = u;
    }
    const head = n === se.b ? this.slice(s.edge, s.s, se.len) : this.slice(s.edge, s.s, 0);
    return dedupe([...head, ...mid, ...tail]);
  }

  /** امتداد مستقيم قدر الإمكان بعد نهاية خط، حتى لا يتوقف السير عند آخر محطة. */
  runout(end: P, dir: P, len: number): P[] {
    const s = this.snap(end), out: P[] = [end], e0 = this.edges[s.edge]!, k = this.slice(s.edge, s.s, e0.len);
    const q = k[k.length - 1]!, forward = (q[0] - end[0]) * dir[0] + (q[1] - end[1]) * dir[1] > 0;
    let ei = s.edge, node = forward ? e0.b : e0.a, got = 0; const used = new Set([ei]);
    const add = (pts: P[]) => { for (const p of pts) { const l = out[out.length - 1]!; got += Math.hypot(p[0] - l[0], p[1] - l[1]); out.push(p); } };
    add(forward ? k : this.slice(s.edge, s.s, 0));
    while (got < len) {
      const a = out[out.length - 2]!, b = out[out.length - 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      let best = -0.3, next = -1, pts: P[] = [];
      for (const i of this.adj[node]!) {
        const e = this.edges[i]!; if (used.has(i) || e.closed) continue;
        const w = e.a === node ? e.pts : [...e.pts].reverse(), m = Math.hypot(w[1]![0] - w[0]![0], w[1]![1] - w[0]![1]) || 1;
        const dot = ((w[1]![0] - w[0]![0]) * (b[0] - a[0]) + (w[1]![1] - w[0]![1]) * (b[1] - a[1])) / (m * l);
        if (dot > best) { best = dot; next = i; pts = w; }
      }
      if (next < 0) break;
      ei = next; used.add(ei); const e = this.edges[ei]!; node = e.a === node ? e.b : e.a; add(pts);
    }
    return dedupe(out);
  }

  snap(p: P) {
    const n = this.nearest(p[0], p[1], true)!;
    const e = this.edges[n.edge]!;
    let s = 0;
    for (let k = 1; k < e.pts.length; k++) {
      const a = e.pts[k - 1]!, b = e.pts[k]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const t = ((n.x - a[0]) * (b[0] - a[0]) + (n.z - a[1]) * (b[1] - a[1])) / (l || 1);
      if (t >= -0.01 && t <= l + 0.01 && Math.hypot(a[0] + ((b[0] - a[0]) * t) / (l || 1) - n.x, a[1] + ((b[1] - a[1]) * t) / (l || 1) - n.z) < 0.05) { s += t; break; }
      s += l;
    }
    return { edge: n.edge, s, p: [n.x, n.z] as P };
  }
  private between(s: { edge: number; s: number }, t: { s: number }) { return this.slice(s.edge, s.s, t.s); }
  private slice(ei: number, s0: number, s1: number): P[] {
    const e = this.edges[ei]!, lo = Math.min(s0, s1), hi = Math.max(s0, s1), out: P[] = [];
    let acc = 0;
    const at = (a: P, b: P, l: number, d: number): P => [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l];
    for (let k = 1; k < e.pts.length; k++) {
      const a = e.pts[k - 1]!, b = e.pts[k]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
      if (acc + l >= lo && acc <= hi) {
        out.push(at(a, b, l, clamp(lo - acc, 0, l)));
        out.push(at(a, b, l, clamp(hi - acc, 0, l)));
      }
      acc += l;
    }
    return s0 <= s1 ? out : out.reverse();
  }
}

function dedupe(p: P[]): P[] {
  const o: P[] = [];
  for (const q of p) { const l = o[o.length - 1]; if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > 0.3) o.push([q[0], q[1]]); }
  return o;
}

/** خط سير محسوب بالأمتار: موضع واتجاه عند أي مسافة، وإسقاط نقطة عليه. */
export class Path {
  s: number[] = [0];
  length: number;
  constructor(public pts: P[]) {
    for (let i = 1; i < pts.length; i++) this.s.push(this.s[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    this.length = this.s[this.s.length - 1]!;
  }
  at(d: number) {
    d = clamp(d, 0, this.length);
    let i = 1;
    while (i < this.s.length - 1 && this.s[i]! < d) i++;
    const a = this.pts[i - 1]!, b = this.pts[i]!, l = this.s[i]! - this.s[i - 1]! || 1, t = (d - this.s[i - 1]!) / l;
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l };
  }
  slice(a: number, b: number): Path {
    const p = this.at(a), q = this.at(b);
    return new Path(dedupe([[p.x, p.z], ...this.pts.filter((_, i) => this.s[i]! > a && this.s[i]! < b), [q.x, q.z]]));
  }
  project(x: number, z: number, hint = -1, window = 60) {
    let best = Infinity, bs = 0;
    for (let i = 1; i < this.pts.length; i++) {
      if (hint >= 0 && (this.s[i]! < hint - window || this.s[i - 1]! > hint + window)) continue;
      const a = this.pts[i - 1]!, b = this.pts[i]!, dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1);
      const d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
      if (d < best) { best = d; bs = this.s[i - 1]! + Math.sqrt(l2) * t; }
    }
    return { s: bs, d: best };
  }
  /** أول انعطاف بعد المسافة d: ‎+1 يسار، ‎-1 يمين. */
  nextTurn(d: number, range = 160): { dist: number; dir: number } | null {
    for (let u = d + 4; u < Math.min(this.length - 6, d + range); u += 4) {
      const a = this.at(u - 7), b = this.at(u + 7);
      const cross = a.dz * b.dx - a.dx * b.dz;
      if (Math.abs(cross) > 0.5) return { dist: Math.max(0, u - d), dir: Math.sign(cross) };
    }
    return null;
  }
}
