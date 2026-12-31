import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit, turned } from '../world/build';

/** مقطع عرضي للهيكل عند z: نصف العرض، والعتبة، وخط الشباك، والأعلى، ونصف عرض السقف.
 *  الأعلام تصف المسافة حتى المقطع التالي: s زجاج جانبي، t زجاج علوي (أمامي أو خلفي)، up فوق خط الشباك مقصورة. */
export interface Rib { z: number; w: number; sill: number; belt: number; top: number; wt: number; s?: boolean; t?: boolean; up?: boolean }
export interface Arch { z: number; y: number; r: number }
type P3 = [number, number, number];

/** هيكل صفيح حقيقي من مقاطع: أقواس عجلات مقصوصة، وخط كتف، وأعمدة، وفتحات زجاج، بحواف مشدودة. */
export function hull(ribs: Rib[], arches: Arch[], o: { bed?: boolean; flare?: number; lite?: boolean } = {}) {
  const at = (z: number): Rib => { let i = 0; while (i < ribs.length - 2 && ribs[i + 1]!.z <= z) i++; const a = ribs[i]!, b = ribs[i + 1]!, k = Math.min(1, Math.max(0, (z - a.z) / (b.z - a.z))), l = (p: number, q: number) => p + (q - p) * k; return { ...a, z, w: l(a.w, b.w), sill: l(a.sill, b.sill), belt: l(a.belt, b.belt), top: l(a.top, b.top), wt: l(a.wt, b.wt) }; };
  const lo = ribs[0]!.z, hi = ribs[ribs.length - 1]!.z, zs = new Set(ribs.map((r) => r.z));
  for (const a of arches) for (const q of [1.001, 0.97, 0.86, 0.66, 0.42, 0.14]) for (const s of [1, -1]) { const z = a.z + s * q * a.r; if (z > lo && z < hi) zs.add(z); }
  const st = [...zs].sort((a, b) => a - b).filter((z, i, A) => i === 0 || z - A[i - 1]! > 0.004).map(at);
  const flare = o.flare ?? 0.016;
  const ring = (r: Rib): P3[] => {
    const H = r.belt - r.sill; let y0 = r.sill, y2 = r.sill + H * 0.42, y3 = r.sill + H * 0.8, out = 0;
    for (const a of arches) { const d = Math.abs(r.z - a.z); if (d < a.r) { const y = a.y + Math.sqrt(a.r * a.r - d * d); y0 = Math.max(y0, y); y2 = Math.max(y2, y + 0.022); y3 = Math.max(y3, y + 0.045); out = flare; } else if (d < a.r * 1.12) out = Math.max(out, flare * 0.4); }
    const up = r.top - r.belt, roof = up > 0.12;
    return [[r.w - 0.07, y0, r.z], [r.w - 0.012 + out, y0, r.z], [r.w + out, y2, r.z], [r.w - 0.006 + out * 0.4, y3, r.z], [r.w - 0.045, r.belt, r.z], roof ? [r.wt, r.top - 0.055, r.z] : [Math.max(r.wt + 0.05, r.w - 0.1), r.belt + up * 0.55, r.z], roof ? [r.wt - 0.055, r.top - 0.008, r.z] : [r.wt * 0.72, r.belt + up * 0.88, r.z], [0, r.top + (roof ? 0.012 : 0), r.z]];
  };
  const low: number[] = [], up: number[] = [], glass: number[] = [], tri = (B: number[], a: P3, b: P3, c: P3) => { B.push(...a, ...b, ...c); B.push(-a[0], a[1], a[2], -c[0], c[1], c[2], -b[0], b[1], b[2]); };
  const R = st.map(ring);
  for (let i = 0; i < st.length - 1; i++) { const r = st[i]!, A = R[i]!, B = R[i + 1]!; for (let k = 0; k < (o.bed ? 4 : 7); k++) { const dst = k >= 4 && r.up ? ((k === 4 && r.s) || (k === 6 && r.t) ? glass : up) : low; tri(dst, A[k]!, A[k + 1]!, B[k + 1]!); tri(dst, A[k]!, B[k + 1]!, B[k]!); } }
  if (!o.bed) for (const [i, front] of [[0, false], [st.length - 1, true]] as const) { // الوجه الأمامي والخلفي
    const A = R[i]!, z = st[i]!.z, r = st[Math.max(0, i - (front ? 1 : 0))]!, split = r.up ? 4 : 7, face = (B: number[], a: number, b: number, c: P3) => { for (let k = a; k < b; k++) if (front) tri(B, A[k]!, A[k + 1]!, c); else tri(B, A[k + 1]!, A[k]!, c); };
    const c: P3 = [0, st[i]!.sill + 0.02, z]; face(low, 0, split, c); if (split === 4) { const m: P3 = [0, st[i]!.belt, z]; if (front) tri(low, A[4]!, m, c); else tri(low, m, A[4]!, c); face(up, 4, 7, m); }
  }
  if (!o.lite) { const n = up.length; for (let i = 0; i < n; i += 9) up.push(...up.slice(i, i + 3), ...up.slice(i + 6, i + 9), ...up.slice(i + 3, i + 6)); } // بطانة المقصورة من الداخل: الأعمدة تُرى من خلف الزجاج
  const make = (p: number[], ang: number) => { if (!p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); return toCreasedNormals(g, ang); };
  return { low: make(low, 0.5)!, up: make(up, 0.55), glass: make(glass, 0.4), at };
}
/** جيب العجلة المعتم خلف القوس. */
export function well(k: Kit, x: number, y: number, z: number, r: number, depth = 0.34) {
  for (const s of [1, -1]) { const g = new THREE.CylinderGeometry(r, r, depth, 14, 1, true, 0, Math.PI); g.scale(-1, 1, 1); k.add(g, 0x141210, { p: [s * (x - depth / 2 - 0.01), y, z], r: [0, 0, Math.PI / 2] }); k.box(0.02, r * 1.15, r * 1.9, 0x141210, { p: [s * (x - depth), y + r * 0.36, z] }); }
}
/** خط فاصل بين ألواح الصفيح يتبع جانب الهيكل. */
export function gap(k: Kit, at: (z: number) => Rib, z: number, from = 0, to = 1, c = 0x24211f) {
  const r = at(z), H = r.belt - r.sill, y = (f: number) => r.sill + H * f; for (const s of [1, -1]) k.box(0.008, y(to) - y(from), 0.011, c, { p: [s * (r.w + 0.0005), (y(from) + y(to)) / 2, z] });
}
/** لمبة بعدسة وإطار: `n` عدسات دائرية داخلها. */
export function light(k: Kit, x: number, y: number, z: number, w: number, h: number, c: number, turn = 0, round = false) {
  const f = z > 0 ? 1 : -1, r: P3 = [0, Math.sign(x) * f * turn, 0];
  if (round) { k.cyl(h * 0.62, h * 0.62, 0.05, 0x8f8f8a, { p: [x, y, z - f * 0.012], r: [Math.PI / 2, r[1], 0] }, 14).cyl(h * 0.5, h * 0.5, 0.055, c, { p: [x, y, z], r: [Math.PI / 2, r[1], 0] }, 14); return; }
  k.rbox(w + 0.028, h + 0.028, 0.05, 0.014, 0x2b2927, { p: [x, y, z - f * 0.014], r }).rbox(w, h, 0.05, 0.016, c, { p: [x, y, z], r });
  if (f > 0) for (const q of [-0.22, 0.24]) k.cyl(h * 0.3, h * 0.34, 0.02, 0xf2f2f0, { p: [x + q * w * Math.cos(r[1]!), y, z + 0.022 - q * w * Math.sin(r[1]!)], r: [Math.PI / 2, 0, 0] }, 10);
}
/** لوحة رقم بلا رقم حقيقي: خطوط فقط. */
export function plate(k: Kit, y: number, z: number) { const f = Math.sign(z); k.box(0.44, 0.1, 0.012, 0xdcd9cc, { p: [0, y, z] }).box(0.05, 0.1, 0.013, 0x3f7a4c, { p: [-0.19 * f, y, z + f * 0.001] }); for (let i = 0; i < 5; i++) k.box(0.028, 0.052, 0.014, 0x33302c, { p: [-0.1 + i * 0.06, y, z + f * 0.001] }); }
/** عجلة ثابتة لسيارات الشارع: إطار بكتف مدوّر وجنط بفتحات. */
export function rim(k: Kit, x: number, z: number, r: number, w = 0.19, cap = false) {
  const s = Math.sign(x), q = w / 2, R: P3 = [0, 0, Math.PI / 2];
  k.add(turned([[r * 0.62, -q * 0.9], [r * 0.9, -q], [r * 0.985, -q * 0.72], [r, 0], [r * 0.985, q * 0.72], [r * 0.9, q], [r * 0.62, q * 0.9]], 1, 16), 0x211f1d, { p: [x, r, z], r: R });
  k.cyl(r * 0.63, r * 0.63, w * 0.5, 0x2c2a28, { p: [x, r, z], r: R }, 14).add(new THREE.TorusGeometry(r * 0.62, 0.012, 4, 16), 0xb7b4ab, { p: [x + s * q * 0.92, r, z], r: [0, Math.PI / 2, 0] });
  if (cap) { k.add(turned([[0, 0.05], [r * 0.3, 0.045], [r * 0.55, 0.012], [r * 0.6, 0]], 1, 14), 0xaeaba2, { p: [x + s * q * 0.7, r, z], r: [0, 0, -s * Math.PI / 2] }); return; }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; k.box(0.03, r * 0.6, r * 0.17, 0xb0ada4, { p: [x + s * q * 0.66, r + Math.cos(a) * r * 0.31, z + Math.sin(a) * r * 0.31], r: [a, 0, 0] }); }
  k.cyl(r * 0.16, r * 0.2, 0.05, 0x8d8a82, { p: [x + s * q * 0.72, r, z], r: R }, 8);
}
/** غبار الطريق على أسفل الهيكل وفوق السطوح، ولمعان دهان تحته. */
export function dusty<T extends THREE.MeshStandardMaterial>(m: T, wheels = false): T {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vL, vLn;${wheels ? 'attribute vec3 hub; attribute float iRoll;\nmat3 rl(float a){float s=sin(a),c=cos(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}' : ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n vLn=objectNormal; ${wheels ? 'float ra=0.; if(hub.z>.5) ra=hub.z<1.5?iRoll/max(hub.x,.1):sin(iRoll*3.1+(hub.z>2.5?3.1416:0.))*.42; if(hub.z>.5) objectNormal=rl(ra)*objectNormal;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vL=position; ${wheels ? 'if(hub.z>.5){ transformed.yz-=hub.xy; transformed=rl(ra)*transformed; transformed.yz+=hub.xy; }' : ''}`);
    if (wheels) s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n if(min(color.r,min(color.g,color.b))<.985) vColor.rgb=color.rgb; // اللون يصبغ الصفيح وحده، لا اللمبات ولا العجلات\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vL, vLn; float dustK;
float h31(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n { float n=vn(vL*3.1)*.6+vn(vL*11.)*.4; dustK=clamp(smoothstep(.95,.3,vL.y+(n-.5)*.5)*.5+max(0.,normalize(vLn).y-.35)*.34*n+.07*n,0.,.8); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.32,.205),dustK); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.95,min(1.,dustK*1.5));');
  };
  m.customProgramCacheKey = () => `dusty${wheels}`; return m;
}
