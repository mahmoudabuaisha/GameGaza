import * as THREE from 'three';
import { Kit, loft, turned, type Vec3 } from './build';
import { rng } from '../core/math';
import type { Instancer } from './props';

/** لوح قماش مرن: شبكة تُزاح رؤوسها فتترهّل وتتجعّد كما يفعل الشادر المشدود بالحبال. */
function cloth(w: number, d: number, nx: number, nz: number, f: (u: number, v: number) => Vec3) {
  const g = new THREE.PlaneGeometry(w, d, nx, nz), p = g.attributes.position!; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i) / w + 0.5, p.getY(i) / d + 0.5));
  g.computeVertexNormals(); return g;
}
const both = (k: Kit, g: THREE.BufferGeometry, c: number) => { k.add(g, c); const b = g.clone().toNonIndexed(), p = b.attributes.position!; for (let i = 0; i < p.count; i += 3) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, x, y, z); } b.computeVertexNormals(); k.add(b, new THREE.Color(c).multiplyScalar(0.5)); };
const sack = (k: Kit, x: number, y: number, z: number, h: number, c: number) => k.add(loft([{ z: -0.3, w: 0.1, y0: 0, y1: 0.12, r: 0.05 }, { z: -0.2, w: 0.17, y0: 0, y1: 0.19, r: 0.08 }, { z: 0.2, w: 0.17, y0: 0, y1: 0.18, r: 0.08 }, { z: 0.3, w: 0.1, y0: 0, y1: 0.12, r: 0.05 }], false, 1), c, { p: [x, y, z], r: [0, h, 0] });
const can = (k: Kit, x: number, z: number, c: number, y = 0, h = 0) => k.rbox(0.2, 0.36, 0.3, 0.045, c, { p: [x, y + 0.18, z], r: [0, h, 0] }).cyl(0.03, 0.035, 0.06, 0x33312d, { p: [x, y + 0.38, z + 0.08] }, 6).box(0.035, 0.035, 0.17, c, { p: [x, y + 0.385, z - 0.04] });
export const YELLOW = 0xd9b03a, BLUE = 0x2f6d9c;

/** خيام ومآوٍ من شوادر وأخشاب، وتفاصيل الحياة اليومية: طوابير المياه وشحن الجوالات وأفران الطين وخيمة التعليم. */
export function shelters(I: Instancer, m: THREE.Material) {
  // خيمة قماش بسقفين مترهلين
  const tn = new Kit(), W = 1.75, L = 2.1, H = 2.15;
  for (const s of [1, -1]) both(tn, cloth(1, 1, 4, 6, (u, v) => { const t = s > 0 ? u : 1 - u; return [s * t * (W + 0.1), H - t * (H - 0.12) - Math.sin(t * Math.PI) * 0.16 - Math.sin(v * Math.PI) * 0.1 * (1 - t) + Math.sin(v * 19 + t * 5) * 0.02, (v - 0.5) * 2 * L]; }), 0xece6d8);
  for (const e of [1, -1]) { const g = new THREE.BufferGeometry(); const z = e * (L - 0.06), q: number[] = e > 0 ? [-W, 0, z, 0, 0, z + 0.05, 0, H - 0.1, z, 0, 0, z + 0.05, W, 0, z, 0, H - 0.1, z] : [W, 0, z, 0, 0, z - 0.05, 0, H - 0.1, z, 0, 0, z - 0.05, -W, 0, z, 0, H - 0.1, z]; g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); tn.add(g, 0xd6cebd); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.42, 0, L + 0.02, 0.5, 0, L + 0.02, 0.03, 1.72, L + 0.02], 3)); g.computeVertexNormals(); tn.add(g, 0x2b2620); }
  for (const s of [1, -1]) for (const z of [-L, L]) tn.cyl(0.008, 0.008, 1.35, 0xb7a98a, { p: [s * (W + 0.42), 0.35, z * 1.06], r: [0, 0, s * 0.95] }, 3);
  for (let i = 0; i < 4; i++) sack(tn, W + 0.12, 0, -1.5 + i * 0.8, 0.1 * (i - 1), 0xcfc6b2);
  I.define('tent', tn.build(), m, 170, 0.36);
  // مأوى من إطار خشب وشوادر مرقّعة: كل نسخة تُصبغ، والرقع ثابتة الألوان
  for (const [name, seed, roof, wall, patch] of [['shelterA', 5, 0xf0ebe0, 0xe4ddce, [0x6f9fbe, 0x9a978c, 0xb99a6a]], ['shelterB', 9, 0x7faac2, 0xd9d2c2, [0xe8e2d4, 0x6b7f5a, 0x9b5f4c]]] as const) {
    const k = new Kit(), r = rng(seed), w = 2.1, d = 1.75, h = 2.05, col = (i: number) => patch[i % 3]!;
    both(k, cloth(1, 1, 7, 6, (u, v) => { const x = (u - 0.5) * 2 * (w + 0.22), z = -(v - 0.5) * 2 * (d + 0.25), e = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) > 0.49 ? 0.16 : 0; return [x, h + 0.12 + z * 0.09 - Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.3 - e + Math.sin(u * 17 + v * 9) * 0.025, z]; }), roof);
    const side = (x0: number, z0: number, x1: number, z1: number, c: number, a = 0, b = 1, y0 = 0, y1 = h, o = 0) => { const L2 = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / L2, nz = -(x1 - x0) / L2; both(k, cloth(1, 1, 6, 2, (u, v) => { const t = a + (b - a) * u, y = y0 + (y1 - y0) * v, q = Math.sin(t * 23 + seed) * 0.035 * (1 - y / h * 0.6) + Math.sin(t * 9) * 0.03; return [x0 + (x1 - x0) * t + nx * (q + o), y, z0 + (z1 - z0) * t + nz * (q + o)]; }), c); };
    // الواجهة نحو ‎+z وفيها باب بستارة مرفوعة
    side(w, d, w, -d, wall); side(-w, -d, -w, d, wall); side(w, -d, -w, -d, col(0)); side(-w, d, w, d, wall, 0, 0.36); side(-w, d, w, d, col(2), 0.62, 1);
    k.box(1.15, 1.85, 0.03, 0x29241e, { p: [-0.08, 0.93, d - 0.3] });
    side(w, d, w, -d, col(1), 0.25, 0.6, 0.5, 1.5, -0.045); side(-w, -d, -w, d, col(2), 0.4, 0.8, 0.2, 1.2, -0.045);
    for (const x of [-w, w]) for (const z of [-d, d]) k.cyl(0.035, 0.04, h + 0.2, 0x8d6f4b, { p: [x, h / 2, z] }, 5);
    for (let i = 0; i < 7; i++) sack(k, (i % 2 ? 1 : -1) * (w + 0.2), 0, -1.3 + Math.floor(i / 2) * 0.75, (r() - 0.5) * 0.4, 0xcdc3ae);
    for (let i = 0; i < 4; i++) k.box(0.3, 0.16, 0.2, 0x9d9488, { p: [-1.4 + i * 0.9, h - 0.02 - Math.sin(((i + 0.5) / 4) * 3.14) * 0.12, -0.9 + (i % 2) * 1.5], r: [0, i, 0] }); // أحجار تثبّت الشادر
    can(k, 1.5, d + 0.35, YELLOW); can(k, 1.2, d + 0.42, BLUE, 0, 0.3);
    I.define(name, k.build(), m, 170, 0.36);
  }
  // نقطة مياه: خزان مرفوع وحنفيات
  const wp = new Kit(); wp.add(turned([[0, 0], [0.88, 0], [0.92, 0.08], [0.92, 0.6], [0.87, 0.64], [0.92, 0.68], [0.92, 1.25], [0.74, 1.5], [0.28, 1.62], [0.26, 1.72], [0, 1.72]], 1, 18), 0xe7e6df, { p: [0, 1.0, 0] });
  for (const x of [-0.75, 0.75]) for (const z of [-0.75, 0.75]) wp.box(0.08, 1, 0.08, 0x6f7472, { p: [x, 0.5, z] }); wp.box(1.8, 0.08, 1.8, 0x7a7f7c, { p: [0, 0.97, 0] }).box(1.7, 0.05, 0.05, 0x6f7472, { p: [0, 0.45, 0.75] });
  wp.cyl(0.03, 0.03, 1.7, 0x9da3a1, { p: [0, 0.82, 1.0], r: [0, 0, Math.PI / 2] }, 6); for (let i = 0; i < 4; i++) wp.cyl(0.02, 0.02, 0.14, 0xb48a3a, { p: [-0.66 + i * 0.44, 0.74, 1.04] }, 5).box(0.09, 0.025, 0.025, 0xb0372c, { p: [-0.66 + i * 0.44, 0.84, 1.05] });
  can(wp, -0.66, 1.08, YELLOW); can(wp, 0.22, 1.08, 0xe5e1d6); I.define('waterpoint', wp.build(), m, 170, 0.2);
  // صف جالونات محجوز فيه الدور
  const cr = new Kit(); [YELLOW, BLUE, 0xe5e1d6, YELLOW, 0x6b8f5a, YELLOW, BLUE].forEach((c, i) => can(cr, (i % 2) * 0.05, i * 0.42, c, 0, (i % 3) * 0.2)); I.define('cans', cr.build(), m, 100, 0.12);
  // نقطة شحن: ألواح شمسية وطاولة وجوالات
  const ch = new Kit(); for (let i = 0; i < 2; i++) ch.box(1.05, 0.04, 1.9, 0x1b2a47, { p: [-1.65 + i * 1.1, 0.72, -0.7], r: [0.75, 0, 0] }).box(1.09, 0.03, 0.04, 0xc9ccd0, { p: [-1.65 + i * 1.1, 0.75, -0.68], r: [0.75, 0, 0] });
  ch.box(1.9, 0.06, 0.75, 0x9a7850, { p: [0.9, 0.76, 0.4] }); for (const x of [0.05, 1.75]) for (const z of [0.1, 0.7]) ch.box(0.06, 0.74, 0.06, 0x7d6140, { p: [x, 0.37, z] });
  ch.rbox(0.42, 0.26, 0.24, 0.02, 0x2b2b2b, { p: [0.4, 0.13, 0.4] }).box(0.12, 0.03, 0.12, 0xc23a28, { p: [0.3, 0.27, 0.4] }); for (let j = 0; j < 2; j++) ch.box(0.62, 0.05, 0.09, 0xe8e6de, { p: [0.55 + j * 0.75, 0.815, 0.22] });
  for (let i = 0; i < 12; i++) ch.box(0.085, 0.015, 0.16, [0x1c1f24, 0x2d3440, 0x30353a][i % 3]!, { p: [0.12 + (i % 6) * 0.31, 0.8, 0.42 + Math.floor(i / 6) * 0.2], r: [0, (i % 5) * 0.09 - 0.2, 0] }).box(0.065, 0.004, 0.13, i % 4 === 1 ? 0x7fd6a0 : 0x3e5a78, { p: [0.12 + (i % 6) * 0.31, 0.81, 0.42 + Math.floor(i / 6) * 0.2], r: [0, (i % 5) * 0.09 - 0.2, 0] });
  I.define('charge', ch.build(), m, 120, 0.12);
  // فرن طين وحطب وصاج
  const ov = new Kit(); ov.add(turned([[0.78, 0], [0.8, 0.32], [0.72, 0.62], [0.5, 0.88], [0.2, 0.98], [0.14, 1.0], [0.12, 0.96]], 1, 12), 0xa57f58).add(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 12), 0x1c130d, { p: [0, 0.32, 0.73], r: [Math.PI / 2 - 0.1, 0, 0] }).add(new THREE.CylinderGeometry(0.16, 0.16, 0.13, 10), 0xd9722a, { p: [0, 0.28, 0.735], r: [Math.PI / 2 - 0.1, 0, 0] });
  for (let i = 0; i < 9; i++) ov.cyl(0.03, 0.035, 0.7 + (i % 3) * 0.1, [0x7c5f40, 0x6a5038, 0x8f7350][i % 3]!, { p: [1.15 + (i % 3) * 0.08, 0.05 + Math.floor(i / 3) * 0.07, 0.1 + (i % 2) * 0.06], r: [Math.PI / 2, 0.1 * i, 0] }, 5);
  ov.box(0.8, 0.05, 0.5, 0x9a7850, { p: [-1.2, 0.45, 0.4] }).box(0.06, 0.45, 0.4, 0x7d6140, { p: [-1.5, 0.22, 0.4] }).box(0.06, 0.45, 0.4, 0x7d6140, { p: [-0.9, 0.22, 0.4] }); for (let i = 0; i < 6; i++) ov.cyl(0.15, 0.15, 0.025, 0xd2a468, { p: [-1.36 + (i % 2) * 0.32, 0.49 + Math.floor(i / 2) * 0.027, 0.4] }, 10);
  I.define('oven', ov.build(), m, 120, 0.16);
  // خيمة التعليم: مظلة طويلة ولوح ومقاعد
  const sc = new Kit(), sw = 3, sd = 2.3; both(sc, cloth(1, 1, 9, 5, (u, v) => [(u - 0.5) * 2 * (sw + 0.3), 2.75 - Math.abs(v - 0.5) * 1.25 - Math.abs(Math.sin(u * Math.PI * 3)) * -0.1 - Math.sin(v * 12) * 0.02, -(v - 0.5) * 2 * (sd + 0.2)]), 0xeee9dd);
  for (const x of [-sw, 0, sw]) for (const z of [-sd, sd]) sc.cyl(0.035, 0.04, 2.15, 0x8d6f4b, { p: [x, 1.07, z] }, 5); sc.box(1.9, 1.05, 0.05, 0x25463c, { p: [-sw + 0.25, 1.35, 0], r: [0, Math.PI / 2, 0] }).box(2.0, 0.05, 0.08, 0x9a7850, { p: [-sw + 0.26, 0.82, 0], r: [0, Math.PI / 2, 0] });
  for (let i = 0; i < 4; i++) sc.box(0.05, 0.03, 0.3 + (i % 2) * 0.35, 0xe9ede8, { p: [-sw + 0.285, 1.68 - i * 0.19, 0.3 - (i % 3) * 0.2] });
  for (let i = 0; i < 3; i++) for (const z of [-0.95, 0.95]) sc.box(0.3, 0.05, 1.4, 0xa9825a, { p: [-1 + i * 1.35, 0.42, z] }).box(0.05, 0.42, 1.2, 0x7d6140, { p: [-1 + i * 1.35, 0.21, z] });
  I.define('school', sc.build(), m, 170, 0.26);
  // أكياس طحين فارغة مملوءة رمل: ساتر أمام ماء المطر
  const sb = new Kit(); for (let y = 0; y < 3; y++) for (let i = 0; i < 5 - y; i++) sack(sb, 0, y * 0.16, -1.2 + i * 0.6 + y * 0.3, 0.12 * ((i + y) % 3) - 0.1, [0xe6e0d2, 0xd5ccb8, 0xc9bfa9][(i + y) % 3]!); I.define('sandbags', sb.build(), m, 110, 0.16);
  // متاع عائلة: فرشات وحرامات وخزان صغير
  const lg = new Kit(); belongings(lg, 0); I.define('luggage', lg.build(), m, 110, 0.16);
}
/** فرشات وحرامات وطناجر وخزان: ما تحمله العائلة حين تنتقل. */
export function belongings(k: Kit, y: number, z = 0) {
  [0xb45b56, 0x4d7590, 0xc9a35c, 0x7a8f63, 0x9a6f8a].forEach((c, i) => k.rbox(1.12 - i * 0.05, 0.15, 1.75 - (i % 2) * 0.12, 0.05, c, { p: [(i % 2) * 0.06, y + 0.09 + i * 0.155, z], r: [0, (i % 3) * 0.05 - 0.05, 0] }));
  k.add(turned([[0, 0], [0.3, 0], [0.31, 0.5], [0.22, 0.6], [0.1, 0.63], [0, 0.63]], 1, 10), 0x24578a, { p: [0.12, y + 0.86, z - 0.45] }).rbox(0.62, 0.34, 0.46, 0.1, 0xd9cfba, { p: [-0.05, y + 1.02, z + 0.3], r: [0, 0.4, 0.1] }).cyl(0.17, 0.15, 0.2, 0xaeb2b2, { p: [0.36, y + 0.96, z + 0.55] }, 10).box(0.42, 0.04, 0.42, 0x3f7a6a, { p: [-0.5, y + 0.95, z - 0.2], r: [0, 0, 1.2] });
  can(k, 0.45, z + 0.05, YELLOW, y + 0.86);
}
