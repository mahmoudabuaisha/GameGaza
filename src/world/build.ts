import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3(), C = new THREE.Color();
export type Vec3 = [number, number, number];
export interface At { p?: Vec3; r?: Vec3; s?: Vec3 | number; limb?: number; shade?: number }

/** يجمع أشكالًا بألوان رؤوس في هندسة واحدة، فيبقى كل نموذج استدعاء رسم واحد. */
export class Kit {
  private parts: THREE.BufferGeometry[] = [];
  constructor(private limbs = false) {}
  add(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, at: At = {}) {
    const q = g.index ? g.toNonIndexed() : g.clone();
    const s = at.s ?? 1;
    M.compose(V.set(...(at.p ?? [0, 0, 0])), Q.setFromEuler(E.set(...(at.r ?? [0, 0, 0]))), typeof s === 'number' ? S.set(s, s, s) : S.set(...s));
    q.applyMatrix4(M);
    q.deleteAttribute('uv');
    if (!q.attributes.normal) q.computeVertexNormals();
    const n = q.attributes.position!.count, c = new Float32Array(n * 3);
    C.set(color);
    const ao = q.getAttribute('ao'); // تعتيم الثنيات والزوايا المحسوب مع الشكل
    for (let i = 0; i < n; i++) { const k = ao ? ao.getX(i) : 1; c[i * 3] = C.r * k; c[i * 3 + 1] = C.g * k; c[i * 3 + 2] = C.b * k; }
    if (ao) q.deleteAttribute('ao');
    q.setAttribute('color', new THREE.BufferAttribute(c, 3));
    if (this.limbs) q.setAttribute('limb', new THREE.BufferAttribute(new Float32Array(n).fill(at.limb ?? 0), 1));
    this.parts.push(q);
    return this;
  }
  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, at: At = {}) { return this.add(new THREE.BoxGeometry(w, h, d), color, at); }
  cyl(r0: number, r1: number, h: number, color: THREE.ColorRepresentation, at: At = {}, seg = 10) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), color, at); }
  ball(r: number, color: THREE.ColorRepresentation, at: At = {}, w = 10, h = 7) { return this.add(new THREE.SphereGeometry(r, w, h), color, at); }
  rbox(w: number, h: number, d: number, r: number, color: THREE.ColorRepresentation, at: At = {}) {
    return this.add(loft([[-d / 2, 0], [-d / 2 + r, 1], [d / 2 - r, 1], [d / 2, 0]].map(([z, f]) => ({ z: z!, w: w / 2 - (f ? 0 : r), y0: -h / 2 + (f ? 0 : r), y1: h / 2 - (f ? 0 : r), r })), true), color, at);
  }
  /** يضم هندسة جاهزة بألوانها. */
  put(g: THREE.BufferGeometry, at: At = {}) {
    const q = g.index ? g.toNonIndexed() : g.clone(), s = at.s ?? 1; q.applyMatrix4(M.compose(V.set(...(at.p ?? [0, 0, 0])), Q.setFromEuler(E.set(...(at.r ?? [0, 0, 0]))), typeof s === 'number' ? S.set(s, s, s) : S.set(...s)));
    this.parts.push(q); return this;
  }
  build() { const g = mergeGeometries(this.parts); g.computeBoundingSphere(); return g; }
}

export interface Station { z: number; w: number; y0: number; y1: number; wt?: number; r?: number }
/** جسم أملس يمر بمقاطع مستديرة الزوايا على طول z: أساس هياكل المركبات والأشخاص. */
export function loft(st: Station[], flat = false, corner = 3): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  const ring = 4 * (corner + 1);
  for (const s of st) {
    const wt = s.wt ?? s.w, r = Math.min(s.r ?? 0.1, (s.y1 - s.y0) / 2 - 1e-3, Math.min(s.w, wt) - 1e-3);
    const cs: [number, number, number][] = [[wt - r, s.y1 - r, 0], [-(wt - r), s.y1 - r, 1], [-(s.w - r), s.y0 + r, 2], [s.w - r, s.y0 + r, 3]];
    for (const [cx, cy, q] of cs) for (let k = 0; k <= corner; k++) { const a = (q + k / corner) * (Math.PI / 2); pos.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r, s.z); }
  }
  for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < ring; k++) {
    const a = i * ring + k, b = i * ring + ((k + 1) % ring), c = a + ring, d = b + ring;
    idx.push(a, b, d, a, d, c);
  }
  const body = pos.length / 3;
  for (const [e, flip] of [[0, true], [st.length - 1, false]] as const) {
    const base = pos.length / 3, s = st[e]!;
    pos.push(0, (s.y0 + s.y1) / 2, s.z);
    for (let k = 0; k < ring; k++) { pos.push(pos[(e * ring + k) * 3]!, pos[(e * ring + k) * 3 + 1]!, s.z); }
    for (let k = 0; k < ring; k++) { const a = base + 1 + k, b = base + 1 + ((k + 1) % ring); if (flip) idx.push(base, b, a); else idx.push(base, a, b); }
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.setAttribute('cap', new THREE.Float32BufferAttribute(Array.from({ length: pos.length / 3 }, (_, i) => (i < body ? 0 : 1)), 1));
  if (flat) g = g.toNonIndexed(); else g = mergeVertices(g, 1e-4);
  g.deleteAttribute('cap');
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2));
  return g;
}
/** جسم دوراني حول y مع مقطع بيضوي. */
export function turned(profile: [number, number][], depth = 1, seg = 12) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  g.scale(1, 1, depth);
  g.computeVertexNormals();
  return g;
}
/** يفصل شجرة كاملة ويحرّر ذاكرة كرت الشاشة التي تستخدمها. */
export function purge(root: THREE.Object3D) {
  root.removeFromParent();
  root.traverse((o) => {
    const m = o as THREE.Mesh; m.geometry?.dispose();
    for (const q of [m.material].flat()) if (q) { for (const v of Object.values(q)) if (v instanceof THREE.Texture && !v.userData.shared) v.dispose(); q.dispose(); }
    if (o instanceof THREE.InstancedMesh || o instanceof THREE.BatchedMesh) o.dispose();
  });
}
/** يكمل خصائص الرؤوس الناقصة حتى تُضم الهندستان. */
function like(g: THREE.BufferGeometry, to: THREE.BufferGeometry) { const n = g.attributes.position!.count; for (const k of Object.keys(g.attributes)) if (!to.attributes[k]) g.deleteAttribute(k); for (const [k, a] of Object.entries(to.attributes)) if (!g.attributes[k]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * a.itemSize), a.itemSize)); return g; }
/** ظل خفيف بلا استدعاء رسم إضافي: النسخة الخفيفة في أول الهندسة، يرسمها الظل وحده، والعين ترى الكاملة. */
export function lightShadow(full: THREE.BufferGeometry, low: THREE.BufferGeometry) {
  const flat = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g), b = flat(full), a = like(flat(low), b), n = a.attributes.position!.count, g = mergeGeometries([a, b]); g.setDrawRange(n, Infinity);
  return { geometry: g, bind(m: THREE.Mesh) { m.onBeforeShadow = () => g.setDrawRange(0, n); m.onAfterShadow = () => g.setDrawRange(n, Infinity); } };
}
