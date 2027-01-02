import * as THREE from 'three';
import type { P, Roads } from './roads';
import { asphalt, drift, paving, sand, track, traffic, chalk } from './textures';
import { photoTexture } from './photos';
import { mirror } from '../core/post';

/** شريط بين إزاحتين على جانبي خط، مع وصل زوايا سليم. */
function ribbon(pts: P[], o0: number, o1: number, pos: number[], uv: number[], world: number, y: number) {
  let s = 0;
  const nrm = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!;
    const d0 = norm(p[0] - a[0], p[1] - a[1]), d1 = norm(b[0] - p[0], b[1] - p[1]);
    const u = i === 0 ? d1 : i === pts.length - 1 ? d0 : norm(d0[0] + d1[0], d0[1] + d1[1]);
    const m = i === 0 || i === pts.length - 1 ? 1 : Math.min(1.6, 1 / Math.max(0.5, u[0] * d0[0] + u[1] * d0[1]));
    return [-u[1] * m, u[0] * m] as P; // يمين الاتجاه
  });
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!, na = nrm[i - 1]!, nb = nrm[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const A: P = [a[0] + na[0] * o0, a[1] + na[1] * o0], B: P = [a[0] + na[0] * o1, a[1] + na[1] * o1], C: P = [b[0] + nb[0] * o1, b[1] + nb[1] * o1], D: P = [b[0] + nb[0] * o0, b[1] + nb[1] * o0];
    const UV = (p: P, v: number, u: number): P => (world ? [p[0] / world, p[1] / world] : [u, v]);
    quad(pos, uv, A, B, C, D, y, UV(A, 0, s / 26), UV(B, 1, s / 26), UV(C, 1, (s + l) / 26), UV(D, 0, (s + l) / 26));
    s += l;
  }
}
const norm = (x: number, z: number): P => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
function quad(pos: number[], uv: number[], A: P, B: P, C: P, D: P, y: number, a: P, b: P, c: P, d: P) {
  const tri = (p: P, q: P, r: P, up: P, uq: P, ur: P) => {
    const cr = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const [Q, R, UQ, UR] = cr > 0 ? [r, q, ur, uq] : [q, r, uq, ur];
    pos.push(p[0], y, p[1], Q[0], y, Q[1], R[0], y, R[1]); uv.push(...up, ...UQ, ...UR);
  };
  tri(A, B, C, a, b, c); tri(A, C, D, a, c, d);
}
function disc(c: P, r: number, pos: number[], uv: number[], world: number, y: number) {
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 6.2832, b = ((i + 1) / 18) * 6.2832, p: P = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r], q: P = [c[0] + Math.cos(b) * r, c[1] + Math.sin(b) * r];
    pos.push(c[0], y, c[1], q[0], y, q[1], p[0], y, p[1]);
    for (const e of [c, q, p]) uv.push(e[0] / world, e[1] / world);
  }
}
const geo = (pos: number[], uv: number[]) => {
  const g = new THREE.BufferGeometry(), n = new Float32Array(pos.length);
  for (let i = 1; i < n.length; i += 3) n[i] = 1;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return g;
};
/** يضيف نقطة على بُعد معيّن من كل طرف. */
function split(pts: P[], d: number): P[] { const a = trim(pts, d, d); return a.length < 2 ? pts : [pts[0]!, ...a, pts[pts.length - 1]!]; }
/** يقصّ الخط من طرفيه بمسافة معطاة. */
export function trim(pts: P[], a: number, b: number): P[] {
  const cut = (p: P[], d: number): P[] => {
    const o = [...p];
    while (o.length > 1) {
      const l = Math.hypot(o[1]![0] - o[0]![0], o[1]![1] - o[0]![1]);
      if (l > d) { o[0] = [o[0]![0] + ((o[1]![0] - o[0]![0]) * d) / l, o[0]![1] + ((o[1]![1] - o[0]![1]) * d) / l]; return o; }
      d -= l; o.shift();
    }
    return [];
  };
  return cut(cut(pts, a).reverse(), b).reverse();
}

/** خشونة مصوّرة للأرض بتكرارها الخاص. */
function relief(name: string, times: number, k: number): THREE.MeshStandardMaterialParameters { const t = photoTexture(name, false); if (!t) return {}; const q = t.clone(); q.repeat.setScalar(times); q.needsUpdate = true; return { normalMap: q, normalScale: new THREE.Vector2(k, k) }; }

/** تفاوت لا يتكرر: ضجيج واسع يغيّر درجة اللون، وخشونة تتبع الخامة نفسها فيلمع الأسود الناعم أكثر من الحصى. */
function vary(m: THREE.MeshStandardMaterial, scale: number, gloss: number) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
float nh(vec2 p){ p = mod(p, 289.); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float nv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(nh(i), nh(i + vec2(1., 0.)), f.x), mix(nh(i + vec2(0., 1.)), nh(i + 1.), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
 float macro = nv(vMapUv * ${scale.toFixed(2)}) * .6 + nv(vMapUv * ${(scale * 3.7).toFixed(2)}) * .4; diffuseColor.rgb *= .84 + macro * .32;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
 roughnessFactor = clamp(roughnessFactor * mix(1., .55 + dot(diffuseColor.rgb, vec3(.33)) * 1.5 + (macro - .5) * .5, ${gloss.toFixed(2)}), .08, 1.);`);
  };
  m.customProgramCacheKey = () => `vary${scale},${gloss}`; return m;
}

export function makeGround(roads: Roads, texSize: number, tint = 0xffffff, wet = false, rich = true): THREE.Group {
  const g = new THREE.Group();
  const layer = (geom: THREE.BufferGeometry, m: THREE.MeshStandardMaterialParameters, order: number, transparent = false) => {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.96, depthWrite: !transparent, transparent, polygonOffset: true, polygonOffsetFactor: -(order + 10), polygonOffsetUnits: -(order + 10) * 6, ...m });
    if (rich && m.map && !transparent) vary(mat, order === -10 ? 0.23 : 0.6, wet ? 0.9 : 0.6); if (wet && order === -8) mirror(mat, 0.62, rich ? '(.12 + .88 * smoothstep(.5, .74, macro))' : '.3');
    const mesh = new THREE.Mesh(geom, mat);
    // الأعلى أولًا وبعد كل المجسمات: الإسفلت ثم الحافة ثم الرصيف ثم الرمل. كل بكسل تُحسب إضاءته مرة واحدة بدل أربع مرات تحت بعضها
    mesh.renderOrder = transparent ? order : -order - 6; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; g.add(mesh);
  };
  const sandTex = sand(texSize), xs = roads.nodes.map((n) => n[0]), zs = roads.nodes.map((n) => n[1]);
  const x0 = Math.min(...xs) - 500, x1 = Math.max(...xs) + 500, z0 = Math.min(...zs) - 500, z1 = Math.max(...zs) + 500, W = 11;
  const gp: number[] = [], gu: number[] = [];
  quad(gp, gu, [x0, z0], [x1, z0], [x1, z1], [x0, z1], 0, [x0 / W, z0 / W], [x1 / W, z0 / W], [x1 / W, z1 / W], [x0 / W, z1 / W]);
  layer(geo(gp, gu), { map: sandTex, ...(rich && relief('sand-n', 2, 0.8)), color: new THREE.Color(tint).multiplyScalar(wet ? 0.72 : 1), roughness: wet ? 0.8 : 0.96 }, -10);

  const walk: [number[], number[]] = [[], []], kerb: [number[], number[]] = [[], []], road: [number[], number[]] = [[], []], sandy: [number[], number[]] = [[], []], marks: [number[], number[]] = [[], []], wear: [number[], number[]] = [[], []];
  const dirt: [number[], number[]] = [[], []], ends: P[] = [];
  for (const e of roads.edges) {
    const w = e.hw;
    if (e.surf) { ribbon(e.pts, -w - 1.3, w + 1.3, ...dirt, 0, 0.012); continue; } // طريق ترابي: أخاديد عجلات وحواف ناعمة
    ribbon(e.pts, -w - 2.6, w + 2.6, ...walk, 5, 0.01);
    ribbon(e.pts, -w - 0.22, w + 0.22, ...kerb, 3, 0.015);
    ribbon(e.pts, -w, w, ...road, 13, 0.02);
    // بُعد التقاطع: لا رمل ولا خطوط داخله
    const cutA = roads.degree(e.a) > 1 ? 9 : 0, cutB = roads.degree(e.b) > 1 ? 9 : 0, inner = trim(e.pts, cutA, cutB);
    if (inner.length < 2) continue;
    ends.push(inner[0]!, inner[inner.length - 1]!);
    // نقاط إضافية قرب الطرفين حتى يتلاشى الرمل بدل أن ينقطع
    const soft = split(inner, 7), back = [...soft].reverse();
    ribbon(soft, w + 1.0, w - 1.7, ...sandy, 0, 0.03);
    ribbon(back, w + 1.0, w - 1.7, ...sandy, 0, 0.03);
    ribbon(soft, -w, w, ...wear, 0, 0.026);
    if (e.cls < 2) {
      for (let s = 0; ; s += 7) { const p = trim(inner, s, 0); if (p.length < 2) break; const L = p.reduce((q, c, i) => (i ? q + Math.hypot(c[0] - p[i - 1]![0], c[1] - p[i - 1]![1]) : 0), 0); if (L < 3.2) break; ribbon(trim(p, 0, L - 3), -0.075, 0.075, ...marks, 3, 0.035); }
      // ممر مشاة باهت عند كل تقاطع
      const near = [roads.degree(e.a) > 2 ? inner : null, roads.degree(e.b) > 2 ? [...inner].reverse() : null]; if (roads.nodes.length) for (const q of near) { if (!q) continue; const bar = trim(q, 0, 0), L = bar.reduce((k, c, i) => (i ? k + Math.hypot(c[0] - bar[i - 1]![0], c[1] - bar[i - 1]![1]) : 0), 0); if (L < 9) continue; if ((e.pts.length * 7 + Math.round(e.len)) % 3 === 0) continue; const seg = trim(q, 0.4, L - 2.9); for (let o = -w + 0.55; o < w - 0.5; o += 0.98) ribbon(seg, o, o + 0.48, ...marks, 3, 0.035); }
    }
  }
  roads.nodes.forEach((n, i) => {
    const paved = roads.edges.filter((e) => (e.a === i || e.b === i) && !e.surf); if (!paved.length) return;
    const w = Math.max(...paved.map((e) => e.hw));
    disc(n, w + 2.6, ...walk, 5, 0.01); disc(n, w + 0.22, ...kerb, 3, 0.015); disc(n, w, ...road, 13, 0.02);
  });
  layer(geo(...walk), { map: paving(texSize), ...(wet && { color: 0x9a9da0, roughness: 0.42 }) }, -9);
  layer(geo(...kerb), { color: 0xa39885 }, -8.5);
  const asp = asphalt(texSize);
  layer(geo(...road), { map: asp, ...(rich && relief('asphalt-n', 2, wet ? 0.5 : 0.9)), ...(wet ? { color: 0x7d8288, roughness: 0.3, envMapIntensity: 1.6 } : { roughness: 0.92 }) }, -8);
  if (dirt[0].length) layer(geo(...dirt), { map: track(texSize), transparent: true, color: wet ? 0x8f8478 : tint, roughness: wet ? 0.55 : 0.96 }, -7.5, true);
  const sg = geo(...sandy), sa = new Float32Array((sandy[0].length / 3) * 4).fill(1);
  for (let i = 0; i < sandy[0].length / 3; i++) { let d = 99; for (const e of ends) d = Math.min(d, Math.hypot(sandy[0][i * 3]! - e[0], sandy[0][i * 3 + 2]! - e[1])); sa[i * 4 + 3] = Math.min(1, Math.max(0, (d - 5.5) / 4)); }
  sg.setAttribute('color', new THREE.BufferAttribute(sa, 4));
  layer(sg, { map: drift(), vertexColors: true, transparent: true, color: new THREE.Color(tint).multiplyScalar(wet ? 0.72 : 1) }, -7, true);
  const wg = geo(...wear), wa = new Float32Array((wear[0].length / 3) * 4).fill(1); for (let i = 0; i < wear[0].length / 3; i++) { let d = 99; for (const e of ends) d = Math.min(d, Math.hypot(wear[0][i * 3]! - e[0], wear[0][i * 3 + 2]! - e[1])); wa[i * 4 + 3] = Math.min(1, Math.max(0, (d - 5) / 5)); }
  wg.setAttribute('color', new THREE.BufferAttribute(wa, 4)); layer(wg, { map: traffic(), vertexColors: true, transparent: true, roughness: wet ? 0.35 : 0.85 }, -7.8, true);
  layer(geo(...marks), { map: chalk(), color: 0xf0ead9, transparent: true, opacity: 0.52 }, -6, true);
  return g;
}
