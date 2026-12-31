import * as THREE from 'three';
import type { P, Roads } from './roads';
import { asphalt, drift, paving, sand, track } from './textures';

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

export function makeGround(roads: Roads, texSize: number, tint = 0xffffff, wet = false): THREE.Group {
  const g = new THREE.Group();
  const layer = (geom: THREE.BufferGeometry, m: THREE.MeshStandardMaterialParameters, order: number, transparent = false) => {
    const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ roughness: 0.96, depthWrite: order === -10, transparent, polygonOffset: true, polygonOffsetFactor: -(order + 10), polygonOffsetUnits: -(order + 10) * 6, ...m }));
    mesh.renderOrder = order; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; g.add(mesh);
  };
  const sandTex = sand(texSize), xs = roads.nodes.map((n) => n[0]), zs = roads.nodes.map((n) => n[1]);
  const x0 = Math.min(...xs) - 500, x1 = Math.max(...xs) + 500, z0 = Math.min(...zs) - 500, z1 = Math.max(...zs) + 500, W = 11;
  const gp: number[] = [], gu: number[] = [];
  quad(gp, gu, [x0, z0], [x1, z0], [x1, z1], [x0, z1], 0, [x0 / W, z0 / W], [x1 / W, z0 / W], [x1 / W, z1 / W], [x0 / W, z1 / W]);
  layer(geo(gp, gu), { map: sandTex, color: new THREE.Color(tint).multiplyScalar(wet ? 0.72 : 1), roughness: wet ? 0.8 : 0.96 }, -10);

  const walk: [number[], number[]] = [[], []], kerb: [number[], number[]] = [[], []], road: [number[], number[]] = [[], []], sandy: [number[], number[]] = [[], []], marks: [number[], number[]] = [[], []];
  const dirt: [number[], number[]] = [[], []];
  for (const e of roads.edges) {
    const w = e.hw;
    if (e.surf) { ribbon(e.pts, -w - 1.3, w + 1.3, ...dirt, 0, 0.012); continue; } // طريق ترابي: أخاديد عجلات وحواف ناعمة
    ribbon(e.pts, -w - 2.6, w + 2.6, ...walk, 5, 0.01);
    ribbon(e.pts, -w - 0.22, w + 0.22, ...kerb, 3, 0.015);
    ribbon(e.pts, -w, w, ...road, 13, 0.02);
    // بُعد التقاطع: لا رمل ولا خطوط داخله
    const cutA = roads.degree(e.a) > 1 ? 9 : 0, cutB = roads.degree(e.b) > 1 ? 9 : 0, inner = trim(e.pts, cutA, cutB);
    if (inner.length < 2) continue;
    const back = [...inner].reverse();
    ribbon(inner, w + 1.0, w - 2.4, ...sandy, 0, 0.03);
    ribbon(back, w + 1.0, w - 2.4, ...sandy, 0, 0.03);
    if (e.cls < 2) {
      for (let s = 0; ; s += 7) { const p = trim(inner, s, 0); if (p.length < 2) break; const L = p.reduce((q, c, i) => (i ? q + Math.hypot(c[0] - p[i - 1]![0], c[1] - p[i - 1]![1]) : 0), 0); if (L < 3.2) break; ribbon(trim(p, 0, L - 3), -0.075, 0.075, ...marks, 13, 0.035); }
    }
  }
  roads.nodes.forEach((n, i) => {
    const paved = roads.edges.filter((e) => (e.a === i || e.b === i) && !e.surf); if (!paved.length) return;
    const w = Math.max(...paved.map((e) => e.hw));
    disc(n, w + 2.6, ...walk, 5, 0.01); disc(n, w + 0.22, ...kerb, 3, 0.015); disc(n, w, ...road, 13, 0.02);
  });
  layer(geo(...walk), { map: paving(texSize / 2) }, -9);
  layer(geo(...kerb), { color: 0xa39885 }, -8.5);
  const asp = asphalt(texSize);
  layer(geo(...road), wet ? { map: asp, color: 0x7d8288, roughness: 0.3, envMapIntensity: 1.6 } : { map: asp, roughness: 0.92 }, -8);
  if (dirt[0].length) layer(geo(...dirt), { map: track(texSize), transparent: true, color: wet ? 0x8f8478 : tint, roughness: wet ? 0.55 : 0.96 }, -7.5, true);
  layer(geo(...sandy), { map: drift(), transparent: true, color: new THREE.Color(tint).multiplyScalar(wet ? 0.72 : 1) }, -7, true);
  layer(geo(...marks), { color: 0xe9e2cf, transparent: true, opacity: 0.55 }, -6, true);
  return g;
}
