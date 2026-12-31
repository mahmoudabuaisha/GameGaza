import { translucent } from '../core/post';
import * as THREE from 'three';
import { rng } from '../core/math';
import { Kit, loft, turned } from './build';
import { clockFace, crops } from './textures';

export type LandmarkType = 'garden' | 'boats' | 'clock' | 'minaret' | 'watertower' | 'souq' | 'greenhouses' | 'palms' | 'castle' | 'kites';
export interface Landmark { group: THREE.Group; /** يتحرك مع الهواء */ sway: { o: THREE.Object3D; y: number; k: number }[]; /** دوائر مشغولة [س، ص، نصف قطر] لا يقف فيها أحد */ solid: [number, number, number][] }
type Put = (name: string, x: number, z: number, h?: number, s?: number | [number, number, number], color?: number, y?: number) => void;
const STONE = [0xcbb58f, 0xbfa780, 0xd6c3a0, 0xb69c76, 0xc9b490];
const shade = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k);

/** جدار من مداميك حجر متفاوتة اللون، مع فراغات اختيارية. */
function courses(k: Kit, r: () => number, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, gap?: (u: number, v: number) => boolean) {
  const bh = 0.62, rows = Math.round(h / bh), cs = Math.cos(ry), sn = Math.sin(ry);
  for (let i = 0; i < rows; i++) for (let u = -w / 2 + (i % 2 ? 0 : -0.55); u < w / 2; u += 1.1) {
    const a = Math.max(-w / 2, u), b = Math.min(w / 2, u + 1.1), m = (a + b) / 2; if (b - a < 0.1 || gap?.(m, (i + 0.5) * bh)) continue;
    k.box(b - a - 0.02, bh - 0.02, d + r() * 0.07, shade(STONE[Math.floor(r() * 5)]!, 0.86 + r() * 0.2), { p: [x + m * cs, y + (i + 0.5) * bh, z - m * sn], r: [0, ry, 0] });
  }
}
/** قارب صيد «حسكة» ملوّن على الرمل. */
function boat(k: Kit, x: number, z: number, h: number, main: number, trim: number, mast = false) {
  const at = (px: number, py: number, pz: number): [number, number, number] => [x + px * Math.cos(h) + pz * Math.sin(h), py, z - px * Math.sin(h) + pz * Math.cos(h)], rot = (tilt = 0): [number, number, number] => [0, h, tilt], y = 0.12;
  const hull = (g: number, c: number, y0: number, y1: number) => k.add(loft([{ z: -2.7, w: 0.5 * g, wt: 0.66 * g, y0: y0 + 0.05, y1: y1 + 0.12, r: 0.06 }, { z: -1.4, w: 0.7 * g, wt: 0.95 * g, y0, y1, r: 0.06 }, { z: 0.6, w: 0.7 * g, wt: 0.98 * g, y0, y1, r: 0.06 }, { z: 1.9, w: 0.42 * g, wt: 0.7 * g, y0: y0 + 0.08, y1: y1 + 0.16, r: 0.05 }, { z: 2.9, w: 0.05, wt: 0.1, y0: y0 + 0.45, y1: y1 + 0.5, r: 0.03 }], false, 3), c, { p: at(0, 0, 0), r: rot() });
  hull(1, main, y, y + 0.5); hull(1.035, trim, y + 0.44, y + 0.62); hull(0.86, 0x7a5c3e, y + 0.6, y + 0.635);
  for (const s of [-1.3, 0.1, 1.3]) k.box(1.5, 0.05, 0.3, 0xb08a5a, { p: at(0, y + 0.72, s), r: rot() });
  k.cyl(0.03, 0.03, 3.2, 0xb08a5a, { p: at(0.5, y + 0.8, 0), r: [Math.PI / 2, 0, h] }, 6);
  if (mast) { k.cyl(0.05, 0.07, 4.6, 0x8d6c47, { p: at(0, 2.5, 0.5) }, 7); k.cyl(0.03, 0.03, 3, 0x8d6c47, { p: at(0, 3.4, -0.3), r: [1.1, h, 0] }, 6); }
}
function tarpGeo(w: number, d: number, sag: number) { const g = new THREE.PlaneGeometry(w, d, 8, 6); g.rotateX(-Math.PI / 2); const p = g.attributes.position!; for (let i = 0; i < p.count; i++) p.setY(i, -Math.cos((p.getX(i) / w) * Math.PI) * Math.cos((p.getZ(i) / d) * Math.PI) * sag); g.computeVertexNormals(); return g; }

/** معلم كل خط: مجسّم أصلي في أرض خالية، واجهته ‎+z نحو الشارع. */
export function buildLandmark(type: Exclude<LandmarkType, 'garden'>, R: number, put: Put, night: boolean): Landmark {
  const g = new THREE.Group(), k = new Kit(), r = rng(type.length * 131 + 7), out: Landmark = { group: g, sway: [], solid: type === 'greenhouses' ? [[5.5, 13, 3.2]] : [] };
  const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  if (type === 'boats') {
    ([[-9, 4, 0.5, 0x2f7ca8, 0xf0ebdf], [-4.5, 5.5, 0.2, 0xd9a02b, 0x20466f], [0.5, 4, 0.7, 0xc23a28, 0xf0ebdf], [6, 5.5, 0.35, 0x2f7d5f, 0xe0b04a], [11, 3, 0.9, 0xf0ebdf, 0x2f7ca8], [-1.5, -5, 1.5, 0x20466f, 0xc23a28]] as const).forEach(([x, z, h, a, b], i) => boat(k, x, z, h, a, b, i === 2 || i === 4));
    // شباك منشورة على أعمدة، وكوخ صيادين
    for (let i = 0; i < 5; i++) { k.cyl(0.05, 0.06, 2.3, 0x8d6c47, { p: [3 + i * 2.2, 1.15, -8] }, 6); if (i) for (let j = 0; j < 9; j++) { k.box(2.2, 0.018, 0.018, 0x3f7f86, { p: [1.9 + i * 2.2, 0.5 + j * 0.2, -8 + Math.sin(j * 0.9) * 0.1] }).box(0.018, 1.6, 0.018, 0x3f7f86, { p: [0.95 + i * 2.2 + j * 0.24, 1.3, -8] }); } }
    k.box(4.4, 2.3, 3, 0x8fa3a0, { p: [-10, 1.15, -7] }).box(4.9, 0.12, 3.6, 0x9a7850, { p: [-10, 2.4, -6.9], r: [0.09, 0, 0] }).box(0.9, 1.8, 0.06, 0x20466f, { p: [-10.8, 0.9, -5.47] }).box(1, 0.8, 0.06, 0x39474c, { p: [-9, 1.4, -5.47] });
    for (const [x, z] of [[-6.5, -6], [-5.9, -6.4], [2, 1.5], [8.6, 1.2]] as const) put('crate', x, z, r() * 6); put('barrel', -7.2, -5.2, 0, 1, 0x2f6fa3);
  } else if (type === 'clock') {
    k.cyl(5.4, 5.7, 0.35, 0xb9ad97, { p: [0, 0.17, 0] }, 28).cyl(3.6, 3.9, 0.35, 0xc8bca5, { p: [0, 0.5, 0] }, 28);
    for (const s of [0, 1, 2, 3]) { const a = s * Math.PI / 2; courses(k, r, 2.9, 9.9, 0.4, Math.sin(a) * 1.3, 0.65, Math.cos(a) * 1.3, a, (u, v) => Math.abs(u) < 0.62 && v > 0.6 && v < 3.9); k.box(1.6, 3.3, 0.08, 0x3d342a, { p: [Math.sin(a) * 1.16, 2.7, Math.cos(a) * 1.16], r: [0, a, 0] }).add(new THREE.TorusGeometry(0.7, 0.14, 6, 14, Math.PI), 0xe2d3b2, { p: [Math.sin(a) * 1.55, 4.2, Math.cos(a) * 1.55], r: [0, a, 0] }); }
    k.box(3.5, 0.3, 3.5, 0xe2d3b2, { p: [0, 10.6, 0] }).box(2.9, 2.7, 2.9, 0xcdb98f, { p: [0, 12.05, 0] }).box(3.5, 0.3, 3.5, 0xe2d3b2, { p: [0, 13.5, 0] }).add(turned([[1.5, 13.6], [1.55, 14.1], [1.2, 14.9], [0.5, 15.5], [0.08, 15.9], [0.05, 16.8], [0, 16.8]], 1, 20), 0x0f6d67);
    const face = clockFace(), fm = new THREE.MeshStandardMaterial({ map: face, roughness: 0.5, ...(night && { emissive: 0xffe6b0, emissiveMap: face, emissiveIntensity: 0.8 }) }); for (const s of [0, 1, 2, 3]) { const q = mesh(new THREE.CircleGeometry(1.12, 28), fm, Math.sin(s * Math.PI / 2) * 1.47, 12.05, Math.cos(s * Math.PI / 2) * 1.47); q.rotation.y = s * Math.PI / 2; }
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.5; put('bench', Math.sin(a) * 7.6, Math.cos(a) * 7.6, a + Math.PI); put(i % 2 ? 'treeTrunk' : 'palmTrunk', Math.sin(a + 0.5) * 9, Math.cos(a + 0.5) * 9); put(i % 2 ? 'treeLeaf' : 'palmLeaf', Math.sin(a + 0.5) * 9, Math.cos(a + 0.5) * 9); }
  } else if (type === 'minaret') {
    courses(k, r, 4.2, 8.1, 0.5, 3, 0, 2, 0); courses(k, r, 4.2, 8.1, 0.5, 3, 0, -2, Math.PI); courses(k, r, 4.2, 8.1, 0.5, 5, 0, 0, Math.PI / 2); courses(k, r, 4.2, 8.1, 0.5, 1, 0, 0, -Math.PI / 2);
    k.box(4.7, 0.35, 4.7, 0xe0cfaa, { p: [3, 8.2, 0] }).cyl(1.55, 1.75, 7.4, 0xccb68e, { p: [3, 12, 0] }, 8).cyl(2.35, 1.6, 0.8, 0xe0cfaa, { p: [3, 15.9, 0] }, 8);
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39; k.box(1.75, 0.8, 0.12, 0xd8c49c, { p: [3 + Math.sin(a) * 2.12, 16.7, Math.cos(a) * 2.12], r: [0, a, 0] }).box(0.42, 1.7, 0.1, 0x3d342a, { p: [3 + Math.sin(a) * 1.55, 13.3, Math.cos(a) * 1.55], r: [-0.02, a, 0] }).box(0.8, 0.12, 0.16, 0xe8dabc, { p: [3 + Math.sin(a) * 1.55, 14.3, Math.cos(a) * 1.55], r: [0, a, 0] }); }
    k.cyl(1.0, 1.05, 3, 0xccb68e, { p: [3, 17.8, 0] }, 8).add(turned([[1.2, 19.3], [1.25, 19.6], [0.95, 20.5], [0.35, 21.2], [0.06, 21.5], [0.05, 22.6], [0, 22.6]], 1, 14), 0x7f9c86);
    // جدار قديم بأقواس، نصفه مهدوم
    courses(k, r, 11, 4.4, 0.7, -5.5, 0, 0.5, 0, (u, v) => (Math.abs(((u + 5.5) % 3.6) - 1.8) < 0.95 && v < 2.7) || v > 4.4 - Math.max(0, -u - 1) * 0.55 - Math.sin(u * 2.3) * 0.5);
    put('rubble', -9.5, -1.5, 1, 0.6); put('bench', -4, 4, 0); put('treeTrunk', -8, 5); put('treeLeaf', -8, 5); put('stall', 8.5, 4, 0); put('umbrella', 8.5, 4, 0, 1, 0x2f7d5f);
  } else if (type === 'watertower') {
    for (let i = 0; i < 6; i++) { const a = i * 1.047; k.cyl(0.3, 0.38, 12.6, 0xb4ab9b, { p: [Math.sin(a) * 3, 6.3, Math.cos(a) * 3] }, 8); for (const y of [4, 8]) k.box(3.1, 0.34, 0.3, 0xa79e8e, { p: [Math.sin(a + 0.52) * 2.6, y, Math.cos(a + 0.52) * 2.6], r: [0, a + 0.52, 0] }); }
    k.cyl(0.9, 0.9, 12.6, 0xbeb5a5, { p: [0, 6.3, 0] }, 12).add(turned([[0, 12.3], [3.2, 12.5], [4.7, 14], [4.75, 14.2], [4.75, 17], [4.9, 17.1], [4.9, 17.4], [3, 18.6], [0.7, 19.1], [0.7, 19.7], [0, 19.8]], 1, 28), 0xe6e2d6).cyl(4.8, 4.8, 0.9, 0x2f7ca8, { p: [0, 15.4, 0] }, 28).cyl(4.82, 4.82, 0.16, 0xf0ebdf, { p: [0, 15.4, 0] }, 28);
    for (let i = 0; i < 26; i++) k.box(0.5, 0.05, 0.05, 0x7b7f7d, { p: [0, 0.5 + i * 0.48, 1.02] }); for (const s of [0.26, -0.26]) k.box(0.05, 12.6, 0.05, 0x7b7f7d, { p: [s, 6.4, 1.02] });
    for (let i = 0; i < 4; i++) { k.cyl(0.03, 0.03, 0.9, 0x4c4a46, { p: [5.5 + i * 0.8, 0.8, 4], r: [0, 0, 0] }, 6).box(0.08, 0.08, 0.3, 0xb87a3c, { p: [5.5 + i * 0.8, 1.2, 4.1] }); put('barrel', 5.5 + i * 0.8, 4.9, 0, 0.7, [0x2f6fa3, 0xe0b04a, 0x2f7d5f, 0xf0ebdf][i]!); } k.box(3.6, 0.5, 0.8, 0xaaa294, { p: [6.7, 0.25, 3.7] });
  } else if (type === 'souq') {
    // سقف شوادر ملوّنة فوق صفّين من البسطات
    const cl = [0xc23a28, 0xe0b04a, 0x2f7d5f, 0xf0ebdf, 0x2f6fa3, 0xd9703a]; for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const q = mesh(tarpGeo(4.6, 5.4, 0.5), new THREE.MeshStandardMaterial({ color: cl[(i + j * 2) % 6]!, side: THREE.DoubleSide, roughness: 0.9, ...(night && { emissive: cl[(i + j * 2) % 6]!, emissiveIntensity: 0.12 }) }), i * 4.3 - 10.75, 3.7 + ((i + j) % 2) * 0.4, j * 5.6 - 4.4); q.rotation.z = (i % 2 ? 1 : -1) * 0.07; out.sway.push({ o: q, y: q.position.y, k: i + j }); }
    for (let i = 0; i < 7; i++) for (const z of [-7.2, -1.6, 4]) k.cyl(0.06, 0.07, 3.9, 0x8d6c47, { p: [i * 4.3 - 12.9, 1.95, z] }, 7);
    for (let i = 0; i < 6; i++) { put('stall', i * 4.3 - 10.75, 2.7, 0, 1.05); put('stall', i * 4.3 - 10.75, -5.6, 0, 1.05); for (let j = 0; j < 3; j++) put('crate', i * 4.3 - 9.3 + j * 0.1, -3.9 + j * 0.65, r() * 6); }
    // بهارات في أكياس مفتوحة
    for (let i = 0; i < 12; i++) k.cyl(0.32, 0.26, 0.55, 0xc9b38a, { p: [i * 0.85 - 4.7, 0.28, 5.2] }, 10).add(turned([[0.3, 0.52], [0.16, 0.7], [0, 0.8]], 1, 10), [0xc4581f, 0xd9a02b, 0x6b7a2f, 0x8a2f22, 0xe3cf9a, 0x5a3a22][i % 6]!, { p: [i * 0.85 - 4.7, 0, 5.2] });
  } else if (type === 'greenhouses') {
    const film = new THREE.MeshStandardMaterial({ color: 0xf2f6f2, transparent: true, opacity: 0.62, side: THREE.DoubleSide, roughness: 0.35 }), field = crops(); field.repeat.set(1, 4);
    for (const x of [-11, 0, 11]) { const cy = new THREE.CylinderGeometry(3.6, 3.6, 22, 16, 4, true, 0, Math.PI); cy.applyQuaternion(new THREE.Quaternion(0.5, 0.5, 0.5, 0.5)); mesh(cy, film, x, 0, -2); const f = mesh(new THREE.PlaneGeometry(6.8, 22), new THREE.MeshStandardMaterial({ map: field }), x, 0.04, -2); f.rotation.x = -Math.PI / 2; for (let i = 0; i < 9; i++) k.add(new THREE.TorusGeometry(3.63, 0.05, 5, 18, Math.PI), 0x9aa3a0, { p: [x, 0, -13 + i * 2.75] }); k.box(1.5, 2.2, 0.06, 0x7b6a54, { p: [x, 1.1, 9.02] }); }
    // بركة ري وشجر حمضيات
    k.cyl(2.7, 2.7, 0.8, 0xaaa294, { p: [5.5, 0.4, 13] }, 20).cyl(2.45, 2.45, 0.05, 0x3f8f96, { p: [5.5, 0.82, 13] }, 20); for (let i = 0; i < 5; i++) { put('treeTrunk', -12 + i * 3.1, 14.5); put('treeLeaf', -12 + i * 3.1, 14.5); }
  } else if (type === 'palms') {
    for (let i = 0; i < 64; i++) { const a = i * 2.4, q = R * 0.94 * Math.sqrt((i + 1) / 64), x = Math.sin(a) * q, z = Math.cos(a) * q, s = 0.95 + r() * 0.65; if (Math.hypot(x + R * 0.45, z + R * 0.2) < 6) continue; const h = r() * 6; put('palmTrunk', x, z, h, s); put('palmLeaf', x, z, h, s); }
    for (let i = 0; i < 3; i++) courses(k, r, 6.5, 1.2, 0.5, -8 + i * 8, 0, R * 0.92, 0);
    k.box(5, 0.08, 1.1, 0x9a7850, { p: [3, 0.8, R * 0.62] }); for (const x of [0.8, 5.2]) k.box(0.08, 0.8, 0.9, 0x7d6140, { p: [x, 0.4, R * 0.62] }); for (let i = 0; i < 6; i++) k.add(turned([[0.32, 0.84], [0.38, 0.98], [0.2, 1.15], [0, 1.2]], 1, 10), i % 2 ? 0x7a3b1c : 0xb5702c, { p: [1.1 + i * 0.8, 0, R * 0.62] });
  } else if (type === 'castle') {
    courses(k, r, 9, 7.4, 1.1, -8.5, 0, 0, 0, (u, v) => v > 6.2 + (Math.floor(u + 50) % 2) * 1.2 || (v > 4.4 && Math.abs(u) < 0.25)); courses(k, r, 7, 6.8, 1.1, 8, 0, 0, 0, (u, v) => v > 6.8 - Math.max(0, u + 0.5) * 1.25 + Math.sin(u * 3) * 0.4);
    courses(k, r, 7.6, 9.9, 1.6, 0.4, 0, 0, 0, (u, v) => (Math.abs(u) < 1.75 && v < 3.6 + Math.sqrt(Math.max(0, 1 - (u / 1.8) ** 2)) * 1.7) || v > 8.7 + (Math.floor(u + 50) % 2) * 1.2);
    k.add(new THREE.TorusGeometry(1.95, 0.26, 6, 18, Math.PI), 0xe6d8b8, { p: [0.4, 3.5, 0.78] }).box(3.2, 0.9, 0.12, 0xe6d8b8, { p: [0.4, 6.9, 0.86] }); for (let i = 0; i < 5; i++) k.box(0.4, 0.5, 0.06, 0xb39a70, { p: [-0.8 + i * 0.6, 6.9, 0.94] });
    for (const [x, h] of [[-13.5, 8.6], [12.2, 4.2]] as const) for (let i = 0; i < 14; i++) { const a = i * 0.449; courses(k, r, 1.12, h - (h < 5 ? (i % 5) * 0.5 : 0), 0.5, x + Math.sin(a) * 2.4, 0, Math.cos(a) * 2.4, a); }
    put('rubble', 13, 3.8, 1, 0.55); for (const x of [-4.5, 5.2]) { put('palmTrunk', x, 5.5); put('palmLeaf', x, 5.5); } put('stall', -8, 5, 0); put('umbrella', -8, 5, 0, 1, 0xc23a28);
  } else {
    // ساحة الطائرات الورقية: خيمة صف كبيرة وطائرات ملوّنة فوق الخيام
    const canvasM = translucent(new THREE.MeshStandardMaterial({ color: 0xf4efe2, side: THREE.DoubleSide, roughness: 0.95, ...(night && { emissive: 0xffd9a0, emissiveIntensity: 0.34 }) }), 0.6);
    const v: number[] = [], L = 7, w = 4.2, tri = (...p: number[][]) => p.forEach((q) => v.push(...q)); for (const s of [1, -1]) { tri([-L, 2.2, s * w], [L, 2.2, s * w], [L, 4.6, 0]); tri([-L, 2.2, s * w], [L, 4.6, 0], [-L, 4.6, 0]); tri([-L, 0, s * w * 1.04], [L, 0, s * w * 1.04], [L, 2.2, s * w]); tri([-L, 0, s * w * 1.04], [L, 2.2, s * w], [-L, 2.2, s * w]); } for (const s of [1, -1]) tri([s * L, 0, w], [s * L, 0, -w], [s * L, 2.2, -w], [s * L, 0, w], [s * L, 2.2, -w], [s * L, 2.2, w], [s * L, 2.2, w], [s * L, 2.2, -w], [s * L, 4.6, 0]);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); tg.computeVertexNormals(); mesh(tg, canvasM, 3, 0, -5);
    const cols = [0xc23a28, 0xe0b04a, 0x2f7d5f, 0x2f6fa3, 0xd9703a, 0x8a4f7d]; for (let i = 0; i < 7; i++) k.box(1.1, 0.75, 0.05, cols[i % 6]!, { p: [-2.2 + i * 1.7, 1.25, -0.66 + 0.02 * i] }); k.box(1.4, 1.9, 0.08, 0x5a4632, { p: [3, 0.95, -0.6] });
    for (let i = 0; i < 9; i++) {
      const kite = new THREE.Group(), kk = new Kit(), c1 = cols[i % 6]!, c2 = cols[(i + 2) % 6]!, s = 1.15 + r() * 0.5; for (let j = 0; j < 6; j++) { const a = j * 1.047, b = a + 1.047, q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, Math.sin(a), Math.cos(a), 0, Math.sin(b), Math.cos(b), 0, 0, 0, 0, Math.sin(b), Math.cos(b), 0, Math.sin(a), Math.cos(a), 0], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0) as number[], 2)); kk.add(q, j % 2 ? c1 : c2); }
      for (let j = 0; j < 7; j++) kk.box(0.16, 0.12, 0.02, j % 2 ? c1 : 0xf0ebdf, { p: [Math.sin(j * 0.8) * 0.16, -1.2 - j * 0.3, 0] });
      const m = new THREE.Mesh(kk.build(), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: night ? 0.05 : 0.02, roughness: 0.8 })); m.scale.setScalar(s); m.rotation.x = -0.5; kite.add(m);
      const x = -12 + (i % 5) * 5.4 + r() * 2, y = 9 + (i % 3) * 3.4 + r() * 2, z = -9 + (i % 4) * 4; kite.position.set(x, y, z); const hand = [-7 + (i % 3) * 2 - x, 1.2 - y, 2 + (i % 2) * 2 - z], pts: THREE.Vector3[] = []; for (let j = 0; j <= 8; j++) { const t = j / 8; pts.push(new THREE.Vector3(hand[0]! * t, hand[1]! * t - Math.sin(t * Math.PI) * 1.2, hand[2]! * t)); }
      kite.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xe8e4d8, transparent: true, opacity: 0.55 }))); g.add(kite); out.sway.push({ o: kite, y, k: i * 1.7 });
    }
    for (let i = 0; i < 4; i++) put('bench', -2 + i * 2.4, 4, Math.PI);
  }
  mesh(k.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  return out;
}
