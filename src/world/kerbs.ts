import * as THREE from 'three';
import { rng } from '../core/math';
import { trim } from './ground';
import { Path, type P, type Roads } from './roads';
import type { Clear } from './buildings';

/** يجمع رباعيات بأي اتجاه مع إحداثيات خامة ولون. */
class Strip {
  pos: number[] = []; uv: number[] = []; col: number[] = [];
  quad(a: number[], b: number[], c: number[], d: number[], uv: [number, number, number, number], k = 1) { const [u0, v0, u1, v1] = uv; this.pos.push(...a, ...b, ...c, ...a, ...c, ...d); this.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); for (let i = 0; i < 6; i++) this.col.push(k, k, k); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
}
/** أجزاء الحافة المكشوفة على بُعد off من محور الشارع: خارج كل شارع آخر، وبعيدًا عن المواقع. */
function runs(roads: Roads, pts: P[], off: number, ok: (x: number, z: number, s: number) => boolean, step = 0.8, min = 1.5, lo = 0, hi = Infinity): P[][] {
  const p = new Path(pts), out: P[][] = []; let from = -1;
  for (let s = lo; ; s += step) {
    const end = s >= p.length || s >= hi, q = p.at(Math.min(s, p.length)), x = q.x - q.dz * off, z = q.z + q.dx * off, on = !end && roads.nearest(x, z, true)!.d > -0.02 && ok(x, z, s);
    if (on && from < 0) from = s; if (!on && from >= 0) { if (s - from > min) { const t = trim(pts, from, Math.max(0, p.length - s + step)); if (t.length > 1) out.push(shift(t, off)); } from = -1; }
    if (end) return out;
  }
}
/** إزاحة خط إلى جانبه مع وصل الزوايا. */
function shift(pts: P[], off: number): P[] {
  const dir = (a: P, b: P): P => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  return pts.map((p, i) => { const a = i ? dir(pts[i - 1]!, p) : dir(p, pts[1]!), b = i < pts.length - 1 ? dir(p, pts[i + 1]!) : a, mx = a[0] + b[0], mz = a[1] + b[1], l = Math.hypot(mx, mz) || 1, m = Math.min(1.5, 1 / Math.max(0.6, (mx * a[0] + mz * a[1]) / l)); return [p[0] - (mz / l) * off * m, p[1] + (mx / l) * off * m]; });
}

/** حجر الرصيف: كتل بمتر، صفّ مدهون أبيض وأسود باهت وصفّ إسمنت. */
function kerbTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d')!, r = rng(23);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 8; i++) {
    const v = row ? (i % 2 ? 84 : 196) : 168 + r() * 24; g.fillStyle = `rgb(${v},${v * 0.975},${v * 0.92})`; g.fillRect(i * 64, row * 64, 64, 64);
    for (let k = 0; k < 26; k++) { const q = 2 + r() * 9; g.fillStyle = `rgba(158,140,112,${0.1 + r() * (row ? 0.55 : 0.3)})`; g.fillRect(i * 64 + r() * 60, row * 64 + r() * 62, q, q * 0.6); }
    g.fillStyle = 'rgba(40,34,26,.75)'; g.fillRect(i * 64, row * 64, 2, 64);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const H = 0.14, D = 0.19;
/** حواف بارزة على جانبي كل شارع معبّد، فيها أحجار ناقصة حيث تكسّر الرصيف. */
export function makeKerbs(roads: Roads, seed: number, worn: number, wet: boolean): THREE.Mesh | null {
  const st = new Strip(), r = rng(seed + 5);
  for (const e of roads.edges) {
    if (e.surf) continue; const painted = e.cls < 2, gaps: [number, number][] = []; for (let s = r() * 20; s < e.len; s += 14 + r() * 34) if (r() < worn) gaps.push([s, s + 1 + r() * 3.5]);
    for (const side of [1, -1]) for (const line of runs(roads, e.pts, side * (e.hw + 0.02), (_x, _z, s) => !gaps.some((q, i) => i % 2 === (side > 0 ? 0 : 1) && s > q[0] && s < q[1]))) {
      const back = shift(line, side * D); let s = 0; const v0 = painted ? 0.02 : 0.52, v1 = v0 + 0.44;
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1]!, b = line[i]!, A = back[i - 1]!, B = back[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), u0 = s / 8, u1 = (s + l) / 8; s += l;
        const f = (p: P, y: number) => [p[0], y, p[1]], q = (x: P, X: P, y0: number, z: P, Z: P, y1: number, k: number) => (side > 0 ? st.quad(f(X, y0), f(x, y0), f(z, y1), f(Z, y1), [u1, v0, u0, v1], k) : st.quad(f(x, y0), f(X, y0), f(Z, y1), f(z, y1), [u0, v0, u1, v1], k));
        q(a, b, 0, a, b, H, 0.86); q(a, b, H, A, B, H, 1); q(B, A, 0, B, A, H, 0.8);
        for (const [p, P2, at] of [[a, A, i === 1], [B, b, i === line.length - 1]] as const) if (at) { const w = side > 0 ? [p, P2] : [P2, p]; st.quad(f(w[0]!, 0), f(w[1]!, 0), f(w[1]!, H), f(w[0]!, H), [0.01, v0, 0.03, v1], 0.8); }
      }
    }
  }
  if (!st.pos.length) return null;
  const m = new THREE.Mesh(st.build(), new THREE.MeshStandardMaterial({ map: kerbTexture(), vertexColors: true, roughness: wet ? 0.45 : 0.92, color: wet ? 0xb4b4b4 : 0xffffff })); m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
}

/** أغطية مناهل ومصارف مطر على طول الشوارع الرئيسية، في رسمة واحدة. */
export function makeCovers(roads: Roads, seed: number): THREE.Mesh | null {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d')!, r = rng(31);
  g.fillStyle = '#7f7a70'; g.beginPath(); g.arc(64, 64, 61, 0, 7); g.fill(); g.fillStyle = '#4a4742'; g.beginPath(); g.arc(64, 64, 51, 0, 7); g.fill(); g.strokeStyle = '#6d6961'; g.lineWidth = 4; for (const q of [44, 30, 16]) { g.beginPath(); g.arc(64, 64, q, 0, 7); g.stroke(); } for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.beginPath(); g.moveTo(64 + Math.cos(a) * 16, 64 + Math.sin(a) * 16); g.lineTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); g.stroke(); }
  g.fillStyle = '#7b766b'; g.fillRect(132, 28, 120, 72); g.fillStyle = '#24211d'; g.fillRect(138, 34, 108, 60); g.fillStyle = '#5b5851'; for (let i = 0; i < 9; i++) g.fillRect(141 + i * 12, 34, 6, 60);
  for (let i = 0; i < 60; i++) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(186,160,120,${r() * 0.35})`; g.fillRect(r() * 256, r() * 128, 3 + r() * 14, 2 + r() * 7); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const st = new Strip(), q = rng(seed + 9), put = (e: Roads['edges'][number], s: number, off: number, w: number, l: number, u0: number, u1: number) => { const p = new Path(e.pts).at(s), x = p.x - p.dz * off, z = p.z + p.dx * off, k = (a: number, b: number) => [x + p.dx * a - p.dz * b, 0.045, z + p.dz * a + p.dx * b]; if (roads.nearest(x, z, true)!.edge !== roads.edges.indexOf(e)) return; st.quad(k(-l, w), k(l, w), k(l, -w), k(-l, -w), [u0, 0, u1, 1]); };
  for (const e of roads.edges) { if (e.surf || e.cls > 2) continue; for (let s = 10 + q() * 14; s < e.len - 9; s += 32 + q() * 26) { put(e, s, (q() < 0.5 ? 1 : -1) * e.hw * (0.3 + q() * 0.25), 0.4, 0.4, 0, 0.5); if (q() < 0.7) put(e, s + 7, (q() < 0.5 ? 1 : -1) * (e.hw - 0.32), 0.3, 0.52, 0.5, 1); } }
  if (!st.pos.length) return null;
  const m = new THREE.Mesh(st.build(), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0.25, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -50 })); m.receiveShadow = true; m.renderOrder = -5.5; m.frustumCulled = false; m.matrixAutoUpdate = false; return m;
}

/** أسوار البيوت والأراضي بين المباني: طوب خام أو مقصورة، بارتفاعات وفتحات مختلفة. */
export function makeWalls(roads: Roads, seed: number, share: number, busy: (x: number, z: number, m?: number) => boolean, inside: (x: number, z: number) => boolean, shadows: boolean): { mesh: THREE.Mesh | null; lines: Clear[] } {
  const st = new Strip(), lines: Clear[] = []; if (!share) return { mesh: null, lines };
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d')!, r = rng(41);
  for (let half = 0; half < 2; half++) { const Y = half * 256; g.fillStyle = half ? '#cfc5b2' : '#867f73'; g.fillRect(0, Y, 512, 256);
    if (!half) for (let y = 0; y < 8; y++) for (let x = -1; x < 6; x++) { const v = 142 + r() * 40; g.fillStyle = `rgb(${v},${v - 5},${v - 17})`; g.fillRect(x * 102.4 + (y % 2) * 51 + 2, Y + y * 32 + 2, 98, 28); }
    else { for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '150,136,112' : '230,222,206'},${r() * 0.25})`; g.fillRect(r() * 512, Y + r() * 256, 20 + r() * 90, 8 + r() * 60); } for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(104,92,72,${0.05 + r() * 0.12})`; g.fillRect(r() * 512, Y, 3 + r() * 12, 40 + r() * 170); } g.strokeStyle = 'rgba(92,80,62,.6)'; g.lineWidth = 1.5; for (let i = 0; i < 5; i++) { let x = r() * 512, y = Y + r() * 80; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (r() - 0.5) * 26; y += 6 + r() * 14; g.lineTo(x, y); } g.stroke(); } }
    const d = g.createLinearGradient(0, Y + 256, 0, Y + 150); d.addColorStop(0, 'rgba(140,110,74,.6)'); d.addColorStop(1, 'rgba(140,110,74,0)'); g.fillStyle = d; g.fillRect(0, Y + 150, 512, 106); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const q = rng(seed + 13);
  for (const e of roads.edges) {
    const plots = Array.from({ length: Math.ceil(e.len / 13) * 2 + 2 }, () => ({ on: q() < share, h: 1.05 + q() * 0.75, half: q() < 0.55 ? 0 : 1, gate: q() * 9 }));
    for (const side of [1, -1]) { const at = (s: number) => plots[Math.floor(s / 13) * 2 + (side > 0 ? 0 : 1)]!, off = side * (e.hw + 3.35);
      let cur = -1; for (const line of plots.flatMap((_, i) => { cur = i; return i % 2 === (side > 0 ? 0 : 1) ? [cur] : []; })) {
        const s0 = Math.floor(line / 2) * 13, pl = at(s0); if (!pl?.on || s0 > e.len) continue;
        for (const w of runs(roads, e.pts, off, (x, z, s) => s >= s0 && s < s0 + 12.9 && !(s > s0 + pl.gate && s < s0 + pl.gate + 2) && roads.nearest(x, z, true)!.d > 3 && !busy(x, z, 1.5) && !inside(x, z), 0.6, 3.6, s0, s0 + 13)) {
          const b = shift(w, side * 0.16); let u = 0; const v0 = pl.half ? 0.01 : 0.51, v1 = v0 + Math.min(0.48, pl.h * 0.27);
          const f = (p: P, y: number) => [p[0], y, p[1]], face = (x: P, X: P, y0: number, z: P, Z: P, y1: number, uv: [number, number, number, number], k: number) => (side > 0 ? st.quad(f(X, y0), f(x, y0), f(z, y1), f(Z, y1), [uv[2], uv[1], uv[0], uv[3]], k) : st.quad(f(x, y0), f(X, y0), f(Z, y1), f(z, y1), uv, k));
          for (let i = 1; i < w.length; i++) { const p0 = w[i - 1]!, p1 = w[i]!, b0 = b[i - 1]!, b1 = b[i]!, l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), u1 = u + l / 2.05; face(p0, p1, 0, p0, p1, pl.h, [u, v0, u1, v1], 1); face(b1, b0, 0, b1, b0, pl.h, [u1, v0, u, v1], 0.9); face(p0, p1, pl.h, b0, b1, pl.h, [u, v0 + 0.3, u1, v0 + 0.33], 1.1); u = u1; for (let k = 0; k <= l; k += 2.5) lines.push({ x: p0[0] + ((p1[0] - p0[0]) * k) / l, z: p0[1] + ((p1[1] - p0[1]) * k) / l, r: 0.6 }); }
          for (const [p, B, rev] of [[w[0]!, b[0]!, false], [w[w.length - 1]!, b[b.length - 1]!, true]] as const) { const z = (side > 0) !== rev ? [p, B] : [B, p]; st.quad(f(z[0]!, 0), f(z[1]!, 0), f(z[1]!, pl.h), f(z[0]!, pl.h), [0, v0, 0.08, v1], 0.9); }
        } } }
  }
  if (!st.pos.length) return { mesh: null, lines };
  const m = new THREE.Mesh(st.build(), new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.95 })); m.castShadow = shadows; m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; return { mesh: m, lines };
}
