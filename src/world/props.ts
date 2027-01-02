import { breeze, translucent } from '../core/post';
import * as THREE from 'three';
import { Kit, loft, turned } from './build';
import { rng } from '../core/math';
import { shelters } from './shelters';
import { weather } from './surface';
import { crops, glow, skirt } from './textures';

interface Entry { id: number; x: number; z: number; range: number; on: boolean; near: number; far: number; low: boolean }
/** المسافة التي يتحوّل بعدها المجسّم إلى نسخته الخفيفة. */
const LOD = 17;
/** نسخة خفيفة للبعيد: تُدمج الرؤوس المتقاربة في خلايا، وتُحذف المثلثات التي انطوت. */
export function coarse(g: THREE.BufferGeometry, cell: number) {
  const src = g.index ? g.toNonIndexed() : g, P = src.attributes.position!, n = P.count, cells = new Map<string, [number, number, number, number]>(), keys: string[] = [];
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = `${Math.round(x / cell)},${Math.round(y / cell)},${Math.round(z / cell)}`, c = cells.get(k); keys.push(k);
    if (c) { c[0] += x; c[1] += y; c[2] += z; c[3]++; } else cells.set(k, [x, y, z, 1]);
  }
  const keep: number[] = [], seen = new Set<string>();
  for (let i = 0; i < n; i += 3) { const t = [keys[i]!, keys[i + 1]!, keys[i + 2]!]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue; const id = [...t].sort().join('|'); if (seen.has(id)) continue; seen.add(id); keep.push(i, i + 1, i + 2); }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(src.attributes)) {
    const size = a.itemSize, arr = new Float32Array(keep.length * size);
    keep.forEach((v, j) => { if (name === 'position') { const c = cells.get(keys[v]!)!; for (let k = 0; k < 3; k++) arr[j * 3 + k] = c[k]! / c[3]; } else for (let k = 0; k < size; k++) arr[j * size + k] = a.getComponent(v, k); });
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  if (g.index) out.setIndex([...keep.keys()]);
  return out;
}
/** كل الأدوات ذات الخامة الواحدة في BatchedMesh واحد: استدعاء رسم واحد مع استبعاد البعيد وما خارج الكاميرا. */
export class Instancer {
  group = new THREE.Group();
  private defs = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material; range: number; low: THREE.BufferGeometry | null; all: { m: THREE.Matrix4; x: number; z: number; c: THREE.Color }[] }>();
  private sets: { mesh: THREE.BatchedMesh; list: Entry[] }[] = [];
  define(name: string, geo: THREE.BufferGeometry, mat: THREE.Material, range = 170, cell: number | THREE.BufferGeometry = 0) { this.defs.set(name, { geo, mat, range, low: typeof cell !== 'number' ? cell : cell ? coarse(geo, cell) : null, all: [] }); }
  put(name: string, x: number, y: number, z: number, h = 0, s: number | [number, number, number] = 1, color: THREE.ColorRepresentation = 0xffffff) {
    const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    this.defs.get(name)!.all.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), h), sc), x, z, c: new THREE.Color(color) });
  }
  /** مواضع عنصر على الأرض مع مقياسه، قبل `finish`. */
  spots(name: string) { return (this.defs.get(name)?.all ?? []).map((a) => ({ x: a.x, z: a.z, s: a.m.getMaxScaleOnAxis() })); }
  finish(shadows: boolean) {
    const byMat = new Map<THREE.Material, typeof this.defs extends Map<string, infer D> ? D[] : never>();
    for (const d of this.defs.values()) if (d.all.length) byMat.set(d.mat, [...(byMat.get(d.mat) ?? []), d]);
    for (const [mat, ds] of byMat) {
      const mesh = new THREE.BatchedMesh(ds.reduce((n, d) => n + d.all.length, 0), ds.reduce((n, d) => n + d.geo.attributes.position!.count + (d.low?.attributes.position!.count ?? 0), 0), ds.reduce((n, d) => n + (d.geo.index?.count ?? 0) + (d.low?.index?.count ?? 0), 0), mat), list: Entry[] = [];
      for (const d of ds) { const g = mesh.addGeometry(d.geo), far = d.low ? mesh.addGeometry(d.low) : g; for (const a of d.all) { const id = mesh.addInstance(g); mesh.setMatrixAt(id, a.m); mesh.setColorAt(id, a.c); list.push({ id, x: a.x, z: a.z, range: d.range, on: true, near: g, far, low: false }); } }
      mesh.castShadow = shadows && !mat.transparent; mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false; this.group.add(mesh); this.sets.push({ mesh, list });
      if (mesh.castShadow && ds.some((d) => d.low)) { // الظل يُرسم من النسخة الخفيفة: لا فرق على الأرض، ونصف المثلثات
        const swap = (low: boolean) => { for (const e of list) if (e.on && !e.low && e.near !== e.far) mesh.setGeometryIdAt(e.id, low ? e.far : e.near); }, base = mesh.onBeforeShadow;
        mesh.onBeforeShadow = function (this: THREE.BatchedMesh, ...a: Parameters<typeof base>) { swap(true); base.apply(this, a); }; mesh.onAfterShadow = () => swap(false);
      }
    }
  }
  update(x: number, z: number, scale: number) {
    for (const s of this.sets) for (const e of s.list) { const R = e.range * scale, d = (e.x - x) ** 2 + (e.z - z) ** 2, on = d < R * R, low = d > (LOD * scale) ** 2; if (on !== e.on) { e.on = on; s.mesh.setVisibleAt(e.id, on); } if (on && low !== e.low) { e.low = low; if (e.near !== e.far) s.mesh.setGeometryIdAt(e.id, low ? e.far : e.near); } }
  }
}

export function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!, r = rng(8);
  for (let i = 0; i < 230; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 106, x = 128 + Math.cos(a) * q, y = 128 + Math.sin(a) * q; g.save(); g.translate(x, y); g.rotate(r() * 6.28); const v = r(); g.fillStyle = `rgb(${60 + v * 70},${80 + v * 66},${36 + v * 34})`; g.beginPath(); g.ellipse(0, 0, 13, 5, 0, 0, 7); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function frondTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d')!, r = rng(6);
  for (let y = 14; y < 500; y += 8) { const w = 58 * Math.sin(Math.min(1, (512 - y) / 130) * 1.57) * (0.6 + 0.4 * Math.min(1, y / 120)); for (const s of [1, -1]) { const v = r(); g.strokeStyle = `rgb(${84 + v * 60},${104 + v * 50},${48 + v * 28})`; g.lineWidth = 4.6; g.beginPath(); g.moveTo(64, y); g.lineTo(64 + s * w, y - 40); g.stroke(); } }
  g.strokeStyle = '#8d7f4a'; g.lineWidth = 6; g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 512); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function treeLeaves() {
  const r = rng(17), pos: number[] = [], nor: number[] = [], uv: number[] = [], v = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i < 46; i++) {
    const th = r() * 6.283, ph = Math.acos(1 - r() * 1.55), q = 0.55 + r() * 0.5;
    const c = new THREE.Vector3(Math.sin(ph) * Math.cos(th) * 1.65 * q, 3.3 + Math.cos(ph) * 1.25 * q, Math.sin(ph) * Math.sin(th) * 1.65 * q);
    v.set(c.x, (c.y - 2.7) * 1.2, c.z).normalize();
    u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(v).normalize(); w.crossVectors(v, u);
    const s = 0.72 + r() * 0.35, k = (a: number, b: number) => [c.x + u.x * a * s + w.x * b * s, c.y + u.y * a * s + w.y * b * s, c.z + u.z * a * s + w.z * b * s];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) { pos.push(...k(a, b)); nor.push(v.x, v.y, v.z); uv.push((a + 1) / 2, (b + 1) / 2); }
  }
  return raw(pos, nor, uv);
}
function raw(pos: number[], nor: number[], uv: number[]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; }
/** يطابق صفات هندسات Kit: لون أبيض بلا إحداثيات خامة. */
function plain(g: THREE.BufferGeometry) { g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 3).fill(1), 3)); return g; }
function fronds() {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], r = rng(44), H = 6.6;
  for (let i = 0; i < 22; i++) {
    const a = i * 2.399, lift = 1.15 - (i / 22) * 1.75, L = 2.5 + r() * 0.5, N = 5, p: THREE.Vector3[] = [], cx = Math.cos(a), cz = Math.sin(a);
    let ang = lift, x = 0, y = H;
    p.push(new THREE.Vector3(0, y, 0));
    for (let k = 0; k < N; k++) { x += (Math.cos(ang) * L) / N; y += (Math.sin(ang) * L) / N; ang -= 0.36; p.push(new THREE.Vector3(cx * x, y, cz * x)); }
    for (let k = 0; k < N; k++) for (const s of [1, -1]) {
      const w = 0.42, A = p[k]!, B = p[k + 1]!, off = (q: THREE.Vector3) => new THREE.Vector3(q.x - cz * w * s, q.y - 0.17, q.z + cx * w * s), C = off(B), D = off(A), v0 = k / N, v1 = (k + 1) / N, e = 0.5 + 0.5 * s;
      for (const [q, U, V] of [[A, 0.5, v0], [B, 0.5, v1], [C, e, v1], [A, 0.5, v0], [C, e, v1], [D, e, v0]] as const) { pos.push(q.x, q.y, q.z); nor.push(cx * 0.35, 0.93, cz * 0.35); uv.push(U, V); }
    }
  }
  return raw(pos, nor, uv);
}
/** كومة ركام: كتل إسمنت مكسّرة وبلاطات وحديد تسليح فوق تلّة خشنة. الاتساع نحو 3.4 م. */
export function rubble() {
  const r = rng(77), k = new Kit(), base = new THREE.SphereGeometry(1, 20, 7, 0, Math.PI * 2, 0, Math.PI / 2), p = base.attributes.position!, bump = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), id = `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`; if (!bump.has(id)) bump.set(id, r()); const n = bump.get(id)!, f = 0.84 + n * 0.3 + Math.sin(x * 4 + z * 3) * 0.1;
    p.setXYZ(i, x * f * 3.3, y < 0.01 ? -0.12 : y * (0.55 + n * 0.75), z * f * 3);
  }
  k.add(faceted(base), 0xa59b8d);
  const tones = [0xb7aea0, 0x9c9386, 0xc6bdae, 0x8f867a, 0xa7826a, 0xaaa193];
  for (let i = 0; i < 62; i++) {
    const a = r() * 6.283, q = 0.3 + Math.sqrt(r()) * 3.7, h = Math.max(0.04, 1.05 * (1 - (q / 3.6) ** 2)), s = 0.1 + r() ** 2 * 0.62, g = new THREE.BoxGeometry(s * 1.6, s * (0.35 + r() * 0.6), s * 1.2), v = g.attributes.position!, off = Array.from({ length: 8 }, () => [r() - 0.5, r() - 0.5, r() - 0.5]);
    for (let j = 0; j < v.count; j++) { const c = off[(v.getX(j) > 0 ? 1 : 0) + (v.getY(j) > 0 ? 2 : 0) + (v.getZ(j) > 0 ? 4 : 0)]!; v.setXYZ(j, v.getX(j) + c[0]! * s * 0.6, v.getY(j) + c[1]! * s * 0.35, v.getZ(j) + c[2]! * s * 0.6); }
    k.add(faceted(g), tones[i % 6]!, { p: [Math.cos(a) * q, h, Math.sin(a) * q], r: [r() * 3, r() * 3, r() * 3] });
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.35 + 0.4, q = 1 + r() * 1.1, w = 1.3 + r() * 1.3, d = 0.9 + r() * 0.8; k.box(w, 0.19, d, 0xb9b0a1, { p: [Math.cos(a) * q, 0.62 + r() * 0.5, Math.sin(a) * q], r: [0.7 * Math.sin(a) + r() * 0.2, a, 0.6 * Math.cos(a)] });
    for (let j = 0; j < 5; j++) k.cyl(0.011, 0.011, 0.6 + r() * 0.6, 0x6d4631, { p: [Math.cos(a) * (q + 0.5) + (r() - 0.5) * w * 0.6, 1.05 + r() * 0.3, Math.sin(a) * (q + 0.5) + (r() - 0.5) * 0.5], r: [r() * 2 - 1, 0, r() * 2 - 1] }, 3);
  }
  return k.build();
}
function faceted(g: THREE.BufferGeometry) { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); return q; }

export function defineProps(I: Instancer) {
  const m = weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), { size: 2.2, amount: 0.6, bump: 0.012, dust: 0.3 });
  const cloth = breeze(translucent(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, vertexColors: true }), 0.7), 0.012, 1.6);
  const leaf = breeze(translucent(new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }), 0.4, 'vec3(1.1, 1.15, .55)'), 0.032, 1.8);
  const palm = breeze(translucent(new THREE.MeshStandardMaterial({ map: frondTexture(), alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.85 }), 0.4, 'vec3(1.1, 1.15, .55)'), 0.06, 5);
  // النخلة
  const tr = new Kit(), prof: [number, number][] = [[0.27, 0]];
  for (let i = 0; i < 17; i++) { const y = 0.1 + i * 0.385, w = 0.2 - i * 0.004; prof.push([w + 0.045, y + 0.3], [w, y + 0.33]); }
  tr.add(turned(prof, 1, 9), 0x8d7455); tr.ball(0.3, 0x7f6a45, { p: [0, 6.55, 0], s: [1, 1.1, 1] });
  for (let i = 0; i < 4; i++) tr.ball(0.16, 0xb5702c, { p: [Math.cos(i * 1.6) * 0.42, 6.1, Math.sin(i * 1.6) * 0.42], s: [1, 1.8, 1] }, 7, 5);
  I.define('palmTrunk', tr.build(), m, 170, 0.3); I.define('palmLeaf', fronds(), palm);
  I.define('treeTrunk', new Kit().cyl(0.09, 0.17, 2.4, 0x7c674e, { p: [0, 1.2, 0] }, 8).cyl(0.05, 0.08, 1.2, 0x7c674e, { p: [0.3, 2.6, 0], r: [0, 0, -0.6] }, 6).cyl(0.05, 0.08, 1.2, 0x7c674e, { p: [-0.25, 2.6, 0.15], r: [0.3, 0, 0.6] }, 6).build(), m);
  I.define('treeLeaf', treeLeaves(), leaf);
  const debris = weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }), { photo: 'debris', size: 2.4, amount: 0.95, bump: 0.05, dust: 0.35 }); I.define('rubble', rubble(), debris, 170, 0.34);
  { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); I.define('skirt', g, new THREE.MeshStandardMaterial({ map: skirt(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -40 }), 170); }
  // خزانات الأسطح وألواح شمسية وصحون
  I.define('tank', new Kit().add(turned([[0, 0.35], [0.5, 0.35], [0.52, 0.4], [0.52, 0.75], [0.49, 0.78], [0.52, 0.82], [0.52, 1.2], [0.42, 1.36], [0.16, 1.42], [0.15, 1.5], [0, 1.5]], 1, 14), 0xffffff).box(0.9, 0.06, 0.9, 0x8a8478, { p: [0, 0.32, 0] }).box(0.07, 0.32, 0.8, 0x8a8478, { p: [0.35, 0.16, 0] }).box(0.07, 0.32, 0.8, 0x8a8478, { p: [-0.35, 0.16, 0] }).build(), m, 150, 0.3);
  const sol = new Kit(); for (let i = 0; i < 3; i++) { sol.box(1.0, 0.04, 1.7, 0x1c2b46, { p: [i * 1.06 - 1.06, 0.62, 0], r: [0.5, 0, 0] }); sol.box(1.04, 0.03, 0.03, 0xc9ccd0, { p: [i * 1.06 - 1.06, 0.66, 0.02], r: [0.5, 0, 0] }); } sol.box(0.05, 1.0, 0.05, 0x9a9a96, { p: [1.3, 0.5, -0.6] }).box(0.05, 1.0, 0.05, 0x9a9a96, { p: [-1.3, 0.5, -0.6] });
  I.define('solar', sol.build(), m, 120);
  I.define('dish', new Kit().add(new THREE.SphereGeometry(0.5, 12, 5, 0, 6.284, 0, 0.85), 0xbfbcb3, { p: [0, 0.85, 0.35], r: [-1.9, 0, 0], s: [1, 0.7, 1] }).cyl(0.03, 0.03, 0.8, 0x85827a, { p: [0, 0.4, 0] }, 6).build(), cloth, 80);
  // قطع الواجهات: درابزين بلكونة، أشاير حديد لطابق قادم، مكيّف، ماسورة تصريف
  const rail = new Kit().box(1, 0.05, 0.05, 0x3c4644, { p: [0, 0.94, 0] }).box(1, 0.035, 0.035, 0x3c4644, { p: [0, 0.1, 0] }).box(1, 0.03, 0.03, 0x3c4644, { p: [0, 0.68, 0] }); for (let i = 0; i <= 12; i++) rail.box(0.0075, 0.9, 0.02, 0x3c4644, { p: [i / 12 - 0.5, 0.5, 0] }); I.define('rail', rail.build(), m, 90, new Kit().box(1, 0.07, 0.05, 0x3c4644, { p: [0, 0.92, 0] }).box(1, 0.05, 0.04, 0x3c4644, { p: [0, 0.5, 0] }).build());
  const rb = new Kit().box(0.34, 0.55, 0.34, 0xb3aa9b, { p: [0, 0.27, 0] }); for (const x of [-0.11, 0.11]) for (const z of [-0.11, 0.11]) rb.cyl(0.014, 0.014, 1.15, 0x6b4029, { p: [x, 1.05, z], r: [z * 0.7, 0, x * -0.8] }, 4); I.define('rebar', rb.build(), m, 110, new Kit().box(0.34, 0.55, 0.34, 0xb3aa9b, { p: [0, 0.27, 0] }).box(0.05, 1.1, 0.05, 0x7a5a48, { p: [0, 1.0, 0] }).build());
  I.define('ac', new Kit().box(0.8, 0.54, 0.3, 0xd6d3c8, { p: [0, 0.27, 0.2] }).cyl(0.2, 0.2, 0.02, 0x4c4f4c, { p: [-0.12, 0.27, 0.355], r: [1.5708, 0, 0] }, 12).cyl(0.06, 0.06, 0.03, 0x8d8f89, { p: [-0.12, 0.27, 0.36], r: [1.5708, 0, 0] }, 6).box(0.05, 0.05, 0.36, 0x77756c, { p: [-0.3, -0.02, 0.18] }).box(0.05, 0.05, 0.36, 0x77756c, { p: [0.3, -0.02, 0.18] }).box(0.03, 0.5, 0.03, 0xe4e0d4, { p: [0.36, -0.25, 0.03] }).build(), m, 80, new Kit().box(0.8, 0.54, 0.3, 0xd0cdc2, { p: [0, 0.27, 0.2] }).build());
  I.define('pipe', new Kit().cyl(0.055, 0.055, 1, 0xb9b4a6, { p: [0, 0.5, 0] }, 6).build(), m, 90);
  // عمود كهرباء
  I.define('pole', new Kit().cyl(0.09, 0.14, 7.6, 0x7b6a54, { p: [0, 3.8, 0] }, 8).box(1.7, 0.1, 0.1, 0x6b5a46, { p: [0, 7.1, 0] }).box(1.1, 0.09, 0.09, 0x6b5a46, { p: [0, 6.5, 0] }).cyl(0.05, 0.05, 0.14, 0xd8d5cb, { p: [0.75, 7.2, 0] }, 6).cyl(0.05, 0.05, 0.14, 0xd8d5cb, { p: [-0.75, 7.2, 0] }, 6).box(0.4, 0.55, 0.26, 0x8b8f8a, { p: [0, 5.4, 0.2] }).build(), m);
  // بسطة خضار بمظلة تُصبغ
  const st = new Kit();
  st.box(2.0, 0.07, 1.1, 0x9a7850, { p: [0, 0.78, 0], r: [0.16, 0, 0] }); for (const x of [-0.9, 0.9]) for (const z of [-0.45, 0.45]) st.box(0.06, 0.76, 0.06, 0x7d6140, { p: [x, 0.38, z] });
  const veg = [0xc23a28, 0xe08a2c, 0x5d8a3a, 0xe3c545, 0x6e3a63, 0x3f7a3f];
  for (let i = 0; i < 6; i++) { const cx = (i % 3) * 0.64 - 0.64, cz = Math.floor(i / 3) * 0.5 - 0.25; st.box(0.58, 0.14, 0.44, 0xb08a5a, { p: [cx, 0.88 - cz * 0.16, cz], r: [0.16, 0, 0] }); for (let j = 0; j < 9; j++) st.ball(0.075, veg[i]!, { p: [cx + (j % 3) * 0.17 - 0.17, 0.98 - cz * 0.16, cz + Math.floor(j / 3) * 0.13 - 0.13] }, 6, 5); }
  st.cyl(0.03, 0.03, 2.4, 0x8a8a84, { p: [0, 1.2, -0.4] }, 6);
  I.define('stall', st.build(), m, 130, 0.3);
  const um: number[] = [], un: number[] = [], uu: number[] = [];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, b = ((i + 1) / 8) * 6.283, R = 1.45, A = [0, 2.65, -0.4], B = [Math.cos(b) * R, 2.15, Math.sin(b) * R - 0.4], C = [Math.cos(a) * R, 2.15, Math.sin(a) * R - 0.4], q = (a + b) / 2, D = [C[0]!, 1.98, C[2]!], F = [B[0]!, 1.98, B[2]!]; um.push(...A, ...B, ...C, ...C, ...B, ...F, ...C, ...F, ...D); for (let j = 0; j < 3; j++) un.push(Math.cos(q) * 0.33, 0.94, Math.sin(q) * 0.33); for (let j = 0; j < 6; j++) un.push(Math.cos(q), 0.2, Math.sin(q)); uu.push(...new Array<number>(18).fill(0)); }
  I.define('umbrella', plain(raw(um, un, uu)), cloth, 130);
  { const aw = new Kit().box(1, 0.05, 1.5, 0xffffff, { r: [0.24, 0, 0] }).box(1, 0.2, 0.03, 0xe8e4d8, { p: [0, -0.28, 0.72] }); I.define('awning', aw.build(), m, 110); }
  // حاجز إسمنتي وبرميل
  I.define('block', new Kit().add(loft([{ z: -0.95, w: 0.42, wt: 0.2, y0: 0, y1: 0.95, r: 0.03 }, { z: 0.95, w: 0.42, wt: 0.2, y0: 0, y1: 0.95, r: 0.03 }], true), 0xbab09f).box(0.44, 0.13, 1.92, 0xb8264f, { p: [0, 0.62, 0] }).build(), m);
  I.define('barrel', new Kit().add(turned([[0, 0], [0.29, 0], [0.3, 0.28], [0.31, 0.3], [0.29, 0.32], [0.29, 0.58], [0.31, 0.6], [0.29, 0.62], [0.29, 0.88], [0, 0.88]], 1, 14), 0xffffff).build(), m, 80);
  I.define('crate', new Kit().box(0.55, 0.38, 0.6, 0xbd9160, { p: [0, 0.19, 0] }).box(0.09, 0.385, 0.605, 0xe3d3b0, { p: [0, 0.19, 0] }).box(0.012, 0.18, 0.3, 0xf3f0e6, { p: [0.276, 0.19, 0] }).box(0.012, 0.18, 0.3, 0xf3f0e6, { p: [-0.276, 0.19, 0] }).build(), m, 60);
  // مقعد حديقة وأرجوحة
  I.define('bench', new Kit().box(1.6, 0.06, 0.42, 0x8f6f49, { p: [0, 0.45, 0] }).box(1.6, 0.34, 0.05, 0x8f6f49, { p: [0, 0.78, -0.2], r: [-0.15, 0, 0] }).box(0.1, 0.45, 0.42, 0xaaa294, { p: [0.62, 0.22, 0] }).box(0.1, 0.45, 0.42, 0xaaa294, { p: [-0.62, 0.22, 0] }).build(), m, 110);
  const sw = new Kit(); for (const x of [-2.2, 2.2]) for (const s of [1, -1]) sw.cyl(0.05, 0.05, 2.7, x < 0 ? 0xc23a28 : 0x2f6fa3, { p: [x, 1.28, s * 0.55], r: [s * -0.42, 0, 0] }, 7); sw.cyl(0.055, 0.055, 4.4, 0xe0b04a, { p: [0, 2.5, 0], r: [0, 0, 1.5708] }, 7); for (const x of [-1.2, 0, 1.2]) { sw.box(0.46, 0.04, 0.22, 0x2f7d4f, { p: [x, 0.55, 0] }); for (const s of [1, -1]) sw.cyl(0.012, 0.012, 1.95, 0x77746c, { p: [x + s * 0.2, 1.52, 0] }, 4); }
  I.define('swing', sw.build(), m, 140);
  shelters(I, m);
  // إنارة شمسية: عمود ولوح، ومصباح وبقعة ضوء على الأرض
  I.define('lamp', new Kit().cyl(0.045, 0.06, 5, 0x9aa09c, { p: [0, 2.5, 0] }, 7).box(1.5, 0.05, 0.05, 0x9aa09c, { p: [0.72, 4.85, 0] }).box(0.62, 0.04, 0.44, 0x1c2b46, { p: [0, 5.1, 0], r: [0.5, 0, 0] }).box(0.42, 0.07, 0.18, 0xd8dad4, { p: [1.42, 4.82, 0] }).build(), m, 130);
  I.define('lampPost', new Kit().cyl(0.04, 0.05, 2.9, 0x6c7272, { p: [0, 1.45, 0] }, 6).build(), m, 110);
  I.define('bulb', plain(new THREE.SphereGeometry(0.13, 8, 6)), new THREE.MeshBasicMaterial({ color: 0xfff0c8, fog: false }), 170);
  { const g = new THREE.PlaneGeometry(15, 15); g.rotateX(-Math.PI / 2); I.define('pool', g, new THREE.MeshBasicMaterial({ map: glow(), color: 0xffb866, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -70 }), 120); }
  { const g = new THREE.PlaneGeometry(9.1, 9.1); g.rotateX(-Math.PI / 2); I.define('field', g, new THREE.MeshStandardMaterial({ map: crops(), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 }), 150); }
  return { m };
}
