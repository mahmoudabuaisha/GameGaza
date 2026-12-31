import * as THREE from 'three';
import { Kit, loft } from './build';

/** رموز الأجزاء في الـ shader: العشرات نوع الخامة، والآحاد المفصل. */
export const DYE = 10, SCARF = 20, SKIN = 30, PANTS = 40, HAIR = 50, SHIRT = 60, THOBE = 70, VEST = 80, JACKET = 90;
export const LEG_L = 1, LEG_R = 2, ARM_L = 3, ARM_R = 4, STEP_L = 5, STEP_R = 6, HEAD = 7, HEM = 8;

const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const g2 = (x: number, y: number, w: number) => Math.exp(-(x * x + y * y) / w);

/** [y، نصف العرض، نصف العمق، إزاحة x، إزاحة z] من الأسفل إلى الأعلى */
export type Ring = [number, number, number, number?, number?];
/** جسم يمر بحلقات بيضوية؛ `fold` ثنيات القماش بالمتر حسب الزاوية والارتفاع، و`sq` يقرّب المقطع من المربع. */
export function tube(rings: Ring[], seg: number, o: { fold?: (a: number, y: number) => number; sq?: number } = {}) {
  const pos: number[] = [], ao: number[] = [], idx: number[] = [], e = 2 / (o.sq ?? 2), n = rings.length;
  const pw = (v: number) => Math.sign(v) * Math.abs(v) ** e;
  for (const [y, rx, rz, cx = 0, cz = 0] of rings) for (let k = 0; k < seg; k++) {
    const a = (k / seg) * Math.PI * 2, f = o.fold ? o.fold(a, y) : 0;
    pos.push(cx + pw(Math.sin(a)) * (rx + f), y, cz + pw(Math.cos(a)) * (rz + f)); ao.push(1 + Math.max(-0.4, Math.min(0.08, f * 22)));
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + ((k + 1) % seg), c = a + seg, d = b + seg; idx.push(a, b, d, a, d, c); }
  for (const [r, up] of [[0, false], [n - 1, true]] as const) { const q = rings[r]!, c = pos.length / 3; pos.push(q[3] ?? 0, q[0], q[4] ?? 0); ao.push(0.8); for (let k = 0; k < seg; k++) { const a = r * seg + k, b = r * seg + ((k + 1) % seg); if (up) idx.push(c, a, b); else idx.push(c, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export interface Face { female?: boolean; child?: boolean; old?: boolean; wide?: number }
/** سطح الجمجمة والوجه في اتجاه معيّن: فك وذقن وتجويف عينين وعظم حاجب وخد. */
function skull(x: number, y: number, z: number, f: Face): [number, number, number] {
  const jaw = sm(-0.12, -0.95, y), front = sm(0.1, 0.65, z), ax = Math.abs(x);
  let px = x * 0.0765 * (f.wide ?? 1) * (1 - jaw * (f.female ? 0.4 : f.child ? 0.26 : 0.3)), py = y * (f.child ? 0.112 : 0.119), pz = z * (z < 0 ? 0.1 : 0.094);
  pz += front * sm(-0.2, -0.85, y) * (f.child ? 0.02 : 0.031); if (z < 0) pz *= 1 - 0.35 * sm(-0.15, -0.8, y);
  if (z > 0) { pz -= 0.0085 * g2(ax - 0.42, y - 0.05, 0.035); pz += (f.female || f.child ? 0.001 : 0.0045) * g2(ax * 0.35, y - 0.27, 0.018); const ck = g2(ax - 0.55, y + 0.2, 0.06) * (f.child ? 0.006 : 0.0035); px += Math.sign(x) * ck; pz += ck; if (f.old) pz -= 0.004 * g2(ax - 0.5, y + 0.42, 0.03); }
  if (y < -0.9) py *= 0.97; return [px, py, pz];
}
/** قشرة فوق سطح الرأس: `cover` من 0 (مخفي) إلى 1، ومنها الشعر واللحية والحجاب والكوفية بخط حافة ناعم. */
function shell(f: Face, u: number, v: number, cover: ((x: number, y: number, z: number) => number) | null, lift = 0, fold?: (x: number, y: number, z: number) => number) {
  const pos: number[] = [], ao: number[] = [], vis: number[] = [], idx: number[] = [];
  for (let j = 0; j <= v; j++) for (let i = 0; i < u; i++) {
    const t = -Math.cos((j / v) * Math.PI), r = Math.sqrt(1 - t * t), a = (i / u) * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r, c = cover ? cover(x, t, z) : 1, p = skull(x, t, z, f), k = cover ? -0.006 + c * (lift + 0.006 + (fold ? fold(x, t, z) : 0)) : 0;
    pos.push(p[0] + x * k, p[1] + t * k, p[2] + z * k); vis.push(c);
    ao.push(cover ? 0.86 + 0.14 * c + (fold ? fold(x, t, z) * 20 : 0) : 1 - 0.22 * sm(-0.55, -0.95, t) * sm(0.7, -0.1, z) - (z > 0 ? 0.16 * g2(Math.abs(x) - 0.42, t - 0.08, 0.02) : 0));
  }
  for (let j = 0; j < v; j++) for (let i = 0; i < u; i++) { const a = j * u + i, b = j * u + ((i + 1) % u), c = a + u, d = b + u; for (const q of [[a, b, d], [a, d, c]] as const) if (q[0] !== q[1] && vis[q[0]]! + vis[q[1]]! + vis[q[2]]! > 0.03) idx.push(...q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export type Cover = 'short' | 'bald' | 'girl' | 'hijab' | 'kufiya' | 'cap' | 'none';
export interface HeadSpec extends Face { skin: number; hair: number; cover: Cover; cloth?: number; beard?: number; stubble?: boolean; moustache?: number; /** رموز الـ shader مفعّلة (للناس) أو لا (للسائق) */ code?: boolean; hy: number }
/** رأس كامل مع الرقبة: الأصل على الأرض و`hy` ارتفاع مركز الرأس. */
export function head(k: Kit, o: HeadSpec) {
  const L = (c: number) => (o.code ? c + HEAD : 0), y = o.hy, skin = o.skin, at = (x: number, dy: number, z: number): [number, number, number] => [x, y + dy, z], brow = o.old ? 0xa39c90 : 0x2c1f17, lip = new THREE.Color(skin).multiply(new THREE.Color(o.female ? 0xe9aca0 : 0xdcae9e)).getHex();
  const neck = o.child ? 0.043 : o.female ? 0.047 : 0.056;
  k.add(tube([[y - 0.19, neck * 1.25, neck * 1.2, 0, -0.012], [y - 0.14, neck, neck, 0, -0.008], [y - 0.07, neck * 0.98, neck, 0, -0.006]], 9), skin, { limb: o.code ? SKIN : 0 });
  k.add(shell(o, 18, 14, null), skin, { p: at(0, 0, 0), limb: L(SKIN) });
  const n = o.child ? 0.8 : o.old ? 1.1 : o.female ? 0.9 : 1.05; // الأنف
  k.add(tube([[-0.032, 0.008 * n, 0.006, 0, 0.092], [-0.025, 0.0155 * n, 0.015 * n, 0, 0.095], [-0.014, 0.0125 * n, 0.015 * n, 0, 0.095], [0.002, 0.0078, 0.011, 0, 0.09], [0.02, 0.0065, 0.007, 0, 0.086]], 7), skin, { p: at(0, 0, 0), limb: L(SKIN) });
  for (const s of [1, -1]) {
    k.ball(0.0128, 0xeae4da, { p: at(s * 0.0315, 0.006, 0.0745), s: [1.15, 0.78, 0.9], limb: L(0) }, 7, 5).ball(0.0068, 0x24160f, { p: at(s * 0.0312, 0.0062, 0.0822), s: [1, 1, 0.75], limb: L(0) }, 6, 4);
    k.ball(0.015, skin, { p: at(s * 0.0315, 0.0125, 0.0735), s: [1.2, 0.5, 0.95], r: [0.2, 0, -s * 0.08], limb: L(SKIN) }, 7, 4); // جفن
    k.rbox(0.031, o.female ? 0.0045 : 0.0068, 0.009, 0.002, brow, { p: at(s * 0.033, 0.0275, 0.0865), r: [0, s * 0.34, -s * 0.05], limb: L(0) });
    if (o.cover !== 'hijab' && o.cover !== 'kufiya') k.ball(0.028, skin, { p: at(s * 0.077 * (o.wide ?? 1), -0.004, -0.006), s: [0.32, 1.08, 0.66], r: [0.12, s * 0.35, 0], limb: L(SKIN) }, 7, 5);
  }
  k.ball(0.0215, lip, { p: at(0, -0.0525, 0.0915), s: [1, 0.2, 0.36], limb: L(SKIN) }, 7, 4).ball(0.0185, lip, { p: at(0, -0.0598, 0.0912), s: [1, 0.28, 0.38], limb: L(SKIN) }, 7, 4);
  for (const s of [1, -1]) k.ball(0.0052, lip, { p: at(s * 0.0205, -0.0515, 0.0885), s: [1.3, 0.55, 0.7], r: [0, 0, s * 0.6], limb: L(SKIN) }, 5, 3); // ابتسامة خفيفة
  if (o.moustache !== undefined) k.ball(0.03, o.moustache, { p: at(0, -0.0435, 0.0935), s: [1.08, 0.3, 0.42], limb: L(HAIR) }, 9, 5);
  if (o.beard !== undefined) k.add(shell(o, 18, 12, (x, t, z) => sm(-0.12, -0.3, t + Math.max(0, z - 0.45) * 0.42) * sm(-0.12, 0.12, z) * (1 - sm(0.34, 0.2, Math.abs(x)) * sm(-0.68, -0.58, t) * sm(0.5, 0.7, z)), o.stubble ? 0.0035 : 0.014), o.beard, { p: at(0, 0, 0), limb: L(HAIR) });
  const line = (z: number, brow = 0.56, side = -0.12) => (z > 0 ? side + (brow - side) * sm(0.12, 0.62, z) : side + (-0.52 - side) * sm(0, -0.8, z));
  const scalp = (_x: number, t: number, z: number) => sm(line(z) - 0.04, line(z) + 0.1, t);
  const c = o.cloth ?? 0xffffff;
  if (o.cover === 'short' || o.cover === 'girl' || o.cover === 'cap') k.add(shell(o, 18, 12, scalp, o.cover === 'cap' ? 0.007 : o.cover === 'girl' ? 0.013 : 0.015, (x, t, z) => (o.cover === 'cap' ? 0 : 0.0035 * Math.sin(x * 17 + z * 11 + t * 5))), o.hair, { p: at(0, 0, 0), limb: L(HAIR) });
  if (o.cover === 'bald') k.add(shell(o, 18, 12, (x, t, z) => scalp(x, t, z) * sm(0.62, 0.45, t), 0.01), o.hair, { p: at(0, 0, 0), limb: L(HAIR) });
  if (o.cover === 'girl') for (const s of [1, -1]) k.add(tube([[-0.13, 0.008, 0.008, s * 0.012], [-0.09, 0.02, 0.02, s * 0.01], [-0.03, 0.026, 0.026], [0.015, 0.018, 0.018], [0.03, 0.01, 0.01]], 7), o.hair, { p: at(s * 0.098, 0.005, -0.035), r: [0, 0, s * 0.2], limb: L(HAIR) }).add(new THREE.TorusGeometry(0.015, 0.008, 5, 8), 0xc9405f, { p: at(s * 0.095, 0.028, -0.035), r: [Math.PI / 2, 0, 0], limb: L(0) });
  if (o.cover === 'cap') {
    k.add(shell(o, 18, 12, (_x, t, z) => sm(0.24, 0.36, t - z * 0.12), 0.019), c, { p: at(0, 0, 0), limb: L(0) }).ball(0.008, c, { p: at(0, 0.139, 0), limb: L(0) }, 5, 3);
    k.add(loft([{ z: 0, w: 0.074, y0: 0, y1: 0.009, r: 0.004 }, { z: 0.045, w: 0.07, y0: -0.007, y1: 0.001, r: 0.004 }, { z: 0.078, w: 0.045, y0: -0.018, y1: -0.011, r: 0.003 }], false, 2), c, { p: at(0, 0.052, 0.085), limb: L(0) });
  }
  if (o.cover === 'hijab' || o.cover === 'kufiya') {
    const kf = o.cover === 'kufiya', lc = o.code && o.cloth === undefined ? SCARF : 0, rx = kf ? 0.8 : 0.67, ry = kf ? 1.05 : 0.8;
    const open = (x: number, t: number, z: number) => (z < 0.12 ? 1 : sm(0.92, 1.16, Math.sqrt((x / rx) ** 2 + ((t + (kf ? 0.42 : 0.06)) / ry) ** 2)));
    k.add(shell(o, 20, 15, open, kf ? 0.02 : 0.021, (x, t, z) => 0.0032 * Math.sin(t * 15 + Math.abs(x) * 9 - z * 5)), c, { p: at(0, 0, 0), limb: L(lc) });
    if (!kf) { // غطاء الرقبة ينساب على الكتفين بثنيات مائلة
      k.add(tube([[y - 0.31, 0.172, 0.125, 0, 0.012], [y - 0.255, 0.18, 0.128, 0, 0.008], [y - 0.205, 0.142, 0.112, 0, 0.004], [y - 0.16, 0.092, 0.094, 0, 0.006], [y - 0.115, 0.074, 0.09, 0, 0.008], [y - 0.075, 0.07, 0.088, 0, 0.004]], 18, { fold: (a, yy) => 0.006 * Math.sin(a * 4 + yy * 48) }), c, { limb: lc });
      k.add(tube([[-0.13, 0.03, 0.007], [-0.06, 0.036, 0.011], [0.02, 0.028, 0.011], [0.06, 0.01, 0.006]], 7, { fold: (a, yy) => 0.003 * Math.sin(a * 3 + yy * 40) }), c, { p: [0.045, y - 0.27, 0.142], r: [0.12, 0, 0.1], limb: lc });
    } else {
      k.add(tube([[y - 0.34, 0.185, 0.075, 0, -0.105], [y - 0.26, 0.18, 0.085, 0, -0.085], [y - 0.18, 0.14, 0.085, 0, -0.065], [y - 0.09, 0.108, 0.085, 0, -0.05], [y, 0.098, 0.08, 0, -0.035]], 18, { fold: (a, yy) => 0.007 * Math.sin(a * 6 + yy * 8) }), c, { limb: lc });
      for (const d of [0.056, 0.072]) k.add(new THREE.TorusGeometry(0.093, 0.0085, 5, 16), 0x1f1b18, { p: at(0, d, -0.002), r: [Math.PI / 2 + 0.06, 0, 0], s: [0.93, 1.12, 1], limb: L(0) });
    }
  }
}
/** كف بإبهام وأصابع مضمومة قليلًا، من الرسغ نزولًا. */
export function hand(k: Kit, skin: number, x: number, wrist: number, s: number, limb: number, z = 0) {
  k.add(tube([[-0.142, 0.007, 0.016, -s * 0.012, 0.024], [-0.115, 0.0105, 0.027, -s * 0.008, 0.017], [-0.075, 0.0125, 0.034, -s * 0.002, 0.008], [-0.04, 0.015, 0.031, 0, 0.003], [0, 0.019, 0.022]], 7), skin, { p: [x, wrist, z], limb });
  k.add(tube([[-0.082, 0.005, 0.006, -s * 0.008, 0.044], [-0.055, 0.0085, 0.009, -s * 0.004, 0.039], [-0.025, 0.009, 0.011, 0, 0.022]], 5), skin, { p: [x, wrist, z], limb });
}
/** حذاء بنعل. */
export function shoe(k: Kit, x: number, c: number, sole: number, limb: number, s = 1) {
  k.add(loft([{ z: -0.1, w: 0.03, y0: 0.022, y1: 0.075, r: 0.02 }, { z: -0.06, w: 0.041, y0: 0.022, y1: 0.105, r: 0.03 }, { z: 0.03, w: 0.044, y0: 0.022, y1: 0.095, r: 0.032 }, { z: 0.1, w: 0.048, y0: 0.022, y1: 0.066, r: 0.022 }, { z: 0.165, w: 0.034, y0: 0.022, y1: 0.048, r: 0.013 }], false, 2), c, { p: [x, 0, 0], s, limb });
  k.add(loft([{ z: -0.106, w: 0.034, y0: 0.002, y1: 0.026, r: 0.006 }, { z: 0, w: 0.042, y0: 0.002, y1: 0.024, r: 0.006 }, { z: 0.1, w: 0.052, y0: 0.002, y1: 0.024, r: 0.006 }, { z: 0.173, w: 0.034, y0: 0.006, y1: 0.026, r: 0.006 }], false, 1), sole, { p: [x, 0, 0], s, limb });
}
