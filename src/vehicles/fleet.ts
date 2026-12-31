import * as THREE from 'three';
import { Kit, loft, turned, type Station } from '../world/build';
import type { VehicleId } from '../data/vehicles';
import { chrome, dark, lamp, pickup, seam, trafficModel } from './models';

export interface WheelAt { x: number; z: number; r: number; w: number; steer?: boolean }
/** وصف شكل المركبة. الأصل عند المحور الخلفي على الأرض، والمقدمة نحو ‎+z. */
export interface Shape {
  /** أجزاء تبقى ظاهرة من كرسي السائق، وأجزاء تختفي */
  keep: THREE.BufferGeometry[]; hide: THREE.BufferGeometry[]; glass: THREE.BufferGeometry | null;
  wheels: WheelAt[];
  /** عين السائق؛ للكارة تُحسب من المقطورة لأن السائق يجلس عليها */
  eye: [number, number, number]; onTrailer?: boolean;
  /** cab: لوحة قيادة ومرايا. open: يرى مقدمة المركبة نفسها */
  view: 'cab' | 'open' | 'reins';
  door: [number, number, number, number] | null;
  blob: [number, number, number];
  donkey?: { leg: THREE.BufferGeometry; head: THREE.BufferGeometry };
}
const WH = 0.37;
const car = (x: number, wb: number, r = WH, w = 1): WheelAt[] => [{ x, z: 0, r, w }, { x: -x, z: 0, r, w }, { x, z: wb, r, w, steer: true }, { x: -x, z: wb, r, w, steer: true }];

/** يمطّ المقصورة طولًا دون تكرار النموذج: كل ما بعدها ينزاح للأمام. */
function stretch(g: THREE.BufferGeometry, from: number, to: number, add: number) {
  const p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setZ(i, z + add * Math.min(1, Math.max(0, (z - from) / (to - from)))); }
  g.computeBoundingSphere(); return g;
}
function doubleCab(): Shape {
  const m = pickup(0x9fb0ad), x = new Kit();
  // باب خلفي وواقي أمامي ورف طويل
  for (const s of [1, -1]) { x.box(0.012, 0.6, 0.016, seam, { p: [s * 0.932, 0.76, 2.0] }).rbox(0.03, 0.04, 0.17, 0.012, dark, { p: [s * 0.937, 0.95, 2.14] }).box(0.06, 0.62, 0.09, 0x9fb0ad, { p: [s * 0.8, 1.38, 1.98], r: [0, 0, s * 0.22] }); x.cyl(0.035, 0.035, 0.5, dark, { p: [s * 0.42, 0.72, 4.5] }, 8).box(0.14, 0.06, 2.2, dark, { p: [s * 0.98, 0.42, 1.9] }); }
  x.cyl(0.035, 0.035, 1.3, dark, { p: [0, 0.95, 4.5], r: [0, 0, Math.PI / 2] }, 8).cyl(0.03, 0.03, 1.3, dark, { p: [0, 0.6, 4.5], r: [0, 0, Math.PI / 2] }, 8);
  for (const q of [m.body, m.top, m.glass, m.cabin]) stretch(q, 0.95, 1.9, 0.5);
  return { keep: [m.body, x.build()], hide: [m.top, m.cabin], glass: m.glass, wheels: car(0.87, 3.55, 0.4), eye: [0.36, 1.44, 1.8], view: 'cab', door: [0.94, 0.75, 1.55, 0.92], blob: [3.3, 7.8, 1.6] };
}
function van(): Shape {
  const m = trafficModel('van', false), dz = 1.35, x = new Kit(); m.body.translate(0, 0, dz); m.glass.translate(0, 0, dz);
  { const c = m.body.attributes.color!, a = new THREE.Color(0xffffff), b = new THREE.Color(0xe7e4d8); for (let i = 0; i < c.count; i++) if (c.getX(i) === a.r && c.getY(i) === a.g && c.getZ(i) === a.b) c.setXYZ(i, b.r, b.g, b.b); }
  for (const s of [1, -1]) {
    for (const z of [0, 2.77]) x.cyl(0.43, 0.43, 0.03, dark, { p: [s * 0.885, 0.4, z], r: [0, 0, Math.PI / 2] }, 20);
    for (const z of [1.55, 2.65]) x.box(0.012, 1.0, 0.016, seam, { p: [s * 0.888, 0.95, z] });
    x.rbox(0.03, 0.04, 0.16, 0.012, dark, { p: [s * 0.895, 1.05, 1.72] }).rbox(0.14, 0.2, 0.09, 0.03, dark, { p: [s * 1.02, 1.4, 3.05] }).box(0.1, 0.03, 0.03, dark, { p: [s * 0.92, 1.35, 3.05] });
    x.cyl(0.02, 0.02, 2.8, dark, { p: [s * 0.62, 2.1, 0.6], r: [Math.PI / 2, 0, 0] }, 6);
  }
  for (let i = 0; i < 5; i++) x.cyl(0.018, 0.018, 1.24, dark, { p: [0, 2.1, -0.7 + i * 0.66], r: [0, 0, Math.PI / 2] }, 6);
  x.rbox(0.9, 0.24, 1.0, 0.06, 0x2f7f78, { p: [0.05, 2.23, 0.2] }).cyl(0.09, 0.09, 1.0, 0xd8cdb4, { p: [-0.5, 2.2, 0.9], r: [Math.PI / 2, 0, 0] }, 8);
  x.box(1.1, 0.1, 0.03, dark, { p: [0, 0.68, 3.5] }).rbox(1.6, 0.14, 0.12, 0.04, 0x4c4a46, { p: [0, 0.46, -0.88] });
  return { keep: [], hide: [m.body, x.build()], glass: m.glass, wheels: car(0.84, 2.77, 0.35), eye: [0.36, 1.6, 2.2], view: 'cab', door: [0.894, 0.78, 0.6, 1.1], blob: [3.1, 6.6, 1.3] };
}
function tuktuk(): Shape {
  const m = trafficModel('tuktuk', false), dz = 0.85, x = new Kit(); m.body.translate(0, 0, dz); m.glass.translate(0, 0, dz);
  const c = m.body.attributes.color!, b = new THREE.Color(0x2b6f9e); for (let i = 0; i < c.count; i++) if (c.getX(i) === 1 && c.getY(i) === 1 && c.getZ(i) === 1) c.setXYZ(i, b.r, b.g, b.b);
  // شراشيب على حافة السقف وشوكة العجلة الأمامية
  for (let i = 0; i < 14; i++) x.box(0.05, 0.09, 0.012, [0xe0b04a, 0xb8264f, 0xf0ebdf][i % 3]!, { p: [-0.56 + i * 0.086, 1.74, 1.855] });
  for (const s of [1, -1]) x.cyl(0.02, 0.02, 0.55, dark, { p: [s * 0.1, 0.5, 1.86], r: [-0.25, 0, 0] }, 6).rbox(0.1, 0.12, 0.05, 0.02, dark, { p: [s * 0.62, 1.35, 1.8] }).cyl(0.36, 0.36, 0.03, dark, { p: [s * 0.625, 0.4, 0], r: [0, 0, Math.PI / 2] }, 16);
  x.rbox(0.3, 0.05, 0.6, 0.02, 0x2b6f9e, { p: [0, 0.6, 1.9] });
  return { keep: [m.body, x.build()], hide: [], glass: m.glass, wheels: [{ x: 0.63, z: 0, r: 0.29, w: 0.8 }, { x: -0.63, z: 0, r: 0.29, w: 0.8 }, { x: 0, z: 1.9, r: 0.28, w: 0.7, steer: true }], eye: [0, 1.52, 1.0], view: 'open', door: [0.645, 0.86, 0, 0.72], blob: [2.4, 4.4, 0.7] };
}
function tractor(): Shape {
  const k = new Kit(), red = 0xb23c2a, cream = 0xe9e2cf;
  k.add(loft([{ z: 0.7, w: 0.36, y0: 0.72, y1: 1.34, r: 0.08 }, { z: 1.4, w: 0.36, y0: 0.72, y1: 1.33, r: 0.09 }, { z: 2.4, w: 0.33, y0: 0.72, y1: 1.24, r: 0.1 }, { z: 2.72, w: 0.3, y0: 0.76, y1: 1.16, r: 0.09 }], false, 4), red);
  k.rbox(0.46, 0.34, 0.05, 0.03, dark, { p: [0, 0.96, 2.72] }); for (let i = 0; i < 5; i++) k.box(0.42, 0.014, 0.03, chrome, { p: [0, 0.84 + i * 0.06, 2.75] });
  for (const s of [1, -1]) { lamp(k, s * 0.2, 1.2, 2.66, 0.13, 0.12, 0xfff3d2); k.box(0.012, 0.1, 1.2, cream, { p: [s * 0.362, 1.12, 1.6] }); for (let i = 0; i < 6; i++) k.box(0.01, 0.16, 0.03, dark, { p: [s * 0.352, 0.92, 1.9 + i * 0.09] }); }
  k.box(0.42, 0.34, 2.3, 0x3a3734, { p: [0, 0.58, 1.3] }).box(1.3, 0.12, 0.12, 0x3a3734, { p: [0, 0.44, 2.15] }).cyl(0.13, 0.13, 1.3, 0x3a3734, { p: [0, 0.72, 0], r: [0, 0, Math.PI / 2] }, 10);
  k.cyl(0.035, 0.035, 0.85, 0x4a4744, { p: [0.2, 1.7, 1.75] }, 8).cyl(0.055, 0.055, 0.36, 0x6b655c, { p: [0.2, 1.66, 1.75] }, 8);
  // رفارف فوق العجلات الكبيرة، وكرسي، ومظلة قماش
  for (const s of [1, -1]) { k.add(new THREE.CylinderGeometry(0.82, 0.82, 0.42, 14, 1, true, 0.45, 2.35), red, { p: [s * 0.74, 0.72, 0], r: [0, 0, Math.PI / 2] }); k.box(0.03, 0.5, 1.0, red, { p: [s * 0.5, 1.2, 0] }); lamp(k, s * 0.75, 1.32, -0.62, 0.1, 0.1, 0xb3231c); for (const z of [-0.45, 0.75]) k.cyl(0.022, 0.022, 1.35, dark, { p: [s * 0.52, 1.75, z] }, 6); }
  k.box(1.0, 0.05, 1.0, 0x4c4a46, { p: [0, 0.88, 0.3] }).rbox(0.5, 0.1, 0.44, 0.04, 0x2a2725, { p: [0, 1.2, 0] }).rbox(0.5, 0.4, 0.09, 0.04, 0x2a2725, { p: [0, 1.42, -0.24], r: [-0.15, 0, 0] }).cyl(0.03, 0.03, 0.5, dark, { p: [0, 1.28, 0.72], r: [-0.6, 0, 0] }, 8);
  k.rbox(1.35, 0.06, 1.5, 0.03, cream, { p: [0, 2.42, 0.15] }).box(0.36, 0.3, 0.5, 0x3a3734, { p: [0, 0.62, -0.75] });
  return { keep: [k.build()], hide: [], glass: null, wheels: [{ x: 0.76, z: 0, r: 0.72, w: 1.7 }, { x: -0.76, z: 0, r: 0.72, w: 1.7 }, { x: 0.66, z: 2.15, r: 0.4, w: 0.9, steer: true }, { x: -0.66, z: 2.15, r: 0.4, w: 0.9, steer: true }], eye: [0, 1.98, 0.08], view: 'open', door: null, blob: [3.1, 5, 0.9] };
}
function lorry(cold: boolean): Shape {
  const cab = new Kit(), g = new Kit(), k = new Kit(), c = cold ? 0xeceae2 : 0xd9b04a, Wc = 0.98;
  const st: Station[] = [{ z: 2.36, w: Wc, wt: 0.92, y0: 0.62, y1: 2.26, r: 0.1 }, { z: 3.2, w: Wc, wt: 0.92, y0: 0.62, y1: 2.3, r: 0.11 }, { z: 3.52, w: Wc, wt: 0.9, y0: 0.62, y1: 2.24, r: 0.12 }, { z: 3.9, w: 0.97, wt: 0.93, y0: 0.6, y1: 1.42, r: 0.1 }, { z: 4.02, w: 0.93, y0: 0.64, y1: 1.3, r: 0.1 }];
  cab.add(loft(st, false, 4), c);
  g.add(loft([{ z: 3.46, w: 0.88, wt: 0.84, y0: 1.5, y1: 2.24, r: 0.05 }, { z: 3.95, w: 0.87, wt: 0.85, y0: 1.38, y1: 1.47, r: 0.03 }]), 0xffffff);
  for (const s of [1, -1]) {
    g.box(0.02, 0.5, 0.72, 0xffffff, { p: [s * 0.957, 1.78, 3.02], r: [0, 0, s * 0.036] });
    for (const z of [2.52, 3.46]) cab.box(0.012, 1.1, 0.016, seam, { p: [s * 0.982, 1.1, z] });
    cab.rbox(0.03, 0.04, 0.17, 0.012, dark, { p: [s * 0.988, 1.35, 2.66] }).rbox(0.1, 0.34, 0.16, 0.03, dark, { p: [s * 1.14, 1.85, 3.62] }).cyl(0.014, 0.014, 0.26, dark, { p: [s * 1.05, 2.02, 3.6], r: [0, 0, Math.PI / 2] }, 6);
    lamp(cab, s * 0.7, 0.84, 4.04, 0.24, 0.17, 0xfff6dc); lamp(cab, s * 0.88, 0.84, 3.95, 0.08, 0.15, 0xe08a2c); cab.box(0.34, 0.06, 0.5, dark, { p: [s * 0.86, 0.5, 2.5] });
    k.cyl(0.5, 0.5, 0.03, dark, { p: [s * 0.985, 0.48, 3], r: [0, 0, Math.PI / 2] }, 20);
  }
  cab.rbox(1.1, 0.24, 0.05, 0.03, dark, { p: [0, 1.1, 4.0] }); for (let i = 0; i < 4; i++) cab.box(1.0, 0.016, 0.03, chrome, { p: [0, 1.02 + i * 0.055, 4.03] });
  cab.rbox(1.9, 0.2, 0.16, 0.05, 0x55534e, { p: [0, 0.56, 4.0] }).box(1.5, 0.12, 0.05, dark, { p: [0, 2.32, 3.3] });
  // الهيكل والصندوق
  k.box(0.7, 0.18, 4.7, 0x34312e, { p: [0, 0.62, 1.2] }).cyl(0.2, 0.2, 0.7, 0x6b6f6c, { p: [0.62, 0.58, 1.5], r: [Math.PI / 2, 0, 0] }, 12).rbox(1.8, 0.12, 0.1, 0.03, 0x55534e, { p: [0, 0.55, -1.25] });
  for (const s of [1, -1]) { lamp(k, s * 0.8, 0.72, -1.24, 0.22, 0.12, 0xb3231c); k.box(0.36, 0.04, 1.05, dark, { p: [s * 0.84, 0.96, 0] }); }
  if (cold) {
    k.rbox(2.04, 1.82, 3.46, 0.05, 0xf2f3ee, { p: [0, 1.93, 0.52] }).box(2.06, 0.08, 3.48, 0x9aa3a2, { p: [0, 1.04, 0.52] }).box(2.052, 0.14, 3.47, 0x4d8fb3, { p: [0, 1.3, 0.52] });
    k.rbox(1.2, 0.5, 0.34, 0.05, 0xc9cec9, { p: [0, 2.58, 2.4] }).box(0.9, 0.3, 0.03, dark, { p: [0, 2.58, 2.58] }); for (const x of [-0.25, 0.25]) k.cyl(0.13, 0.13, 0.03, 0x6b6f6c, { p: [x, 2.58, 2.6], r: [Math.PI / 2, 0, 0] }, 12);
    for (const s of [1, -1]) k.box(0.92, 1.6, 0.03, 0xe6e8e2, { p: [s * 0.48, 1.95, -1.22] }).cyl(0.018, 0.018, 1.6, 0x6f7674, { p: [s * 0.1, 1.95, -1.26] }, 6);
  } else {
    const wd = [0xa9845a, 0x9a7850, 0xb28e63];
    k.box(2.0, 0.08, 3.46, 0x6f5a3d, { p: [0, 1.02, 0.52] }); for (const s of [1, -1]) { for (let r = 0; r < 3; r++) k.box(0.04, 0.16, 3.46, wd[r]!, { p: [s * 0.99, 1.16 + r * 0.18, 0.52] }); for (let i = 0; i < 5; i++) k.box(0.05, 0.58, 0.07, 0x34312e, { p: [s * 1.02, 1.32, -1.16 + i * 0.84] }); }
    for (const z of [-1.2, 2.24]) for (let r = 0; r < 3; r++) k.box(1.98, 0.16, 0.04, wd[(r + 1) % 3]!, { p: [0, 1.16 + r * 0.18, z] });
    k.rbox(0.8, 0.5, 0.8, 0.05, 0x2f7f78, { p: [0.45, 1.32, 1.6] }).rbox(0.66, 0.38, 0.6, 0.05, 0xbd9160, { p: [-0.5, 1.26, 1.65] }).add(turned([[0.2, -0.1], [0.36, -0.1], [0.4, 0], [0.36, 0.1], [0.2, 0.1]], 1, 16), 0x25221f, { p: [-0.4, 1.17, 0.5] }).cyl(0.12, 0.12, 0.8, 0xd8cdb4, { p: [0.3, 1.2, -0.4], r: [0, 0, Math.PI / 2] }, 10);
  }
  return { keep: [k.build()], hide: [cab.build()], glass: g.build(), wheels: [...car(0.93, 3, 0.43, 1), { x: 0.66, z: 0, r: 0.43, w: 0.9 }, { x: -0.66, z: 0, r: 0.43, w: 0.9 }], eye: [0.42, 1.93, 2.95], view: 'cab', door: cold ? [1.026, 2.05, 0.5, 1.9] : [0.99, 1.08, 2.99, 0.84], blob: [3.4, 7.4, 1.4] };
}
/** نعناع: حمار بلدي بحِلس ملوّن وعُدّة خشب، ولا سوط ولا عصا. */
function donkey(): Shape {
  const k = new Kit(), fur = 0x8a7c6c, belly = 0xcfc4b0, darkF = 0x4b4138, hide = 0x7a5236;
  k.add(loft([{ z: -0.34, w: 0.1, y0: 0.86, y1: 1.08, r: 0.09 }, { z: -0.24, w: 0.2, y0: 0.74, y1: 1.16, r: 0.17 }, { z: 0.1, w: 0.235, y0: 0.68, y1: 1.16, r: 0.2 }, { z: 0.55, w: 0.24, y0: 0.66, y1: 1.13, r: 0.2 }, { z: 0.92, w: 0.2, y0: 0.7, y1: 1.18, r: 0.17 }, { z: 1.08, w: 0.12, y0: 0.82, y1: 1.12, r: 0.1 }], false, 5), fur);
  k.add(loft([{ z: -0.05, w: 0.14, y0: 0.665, y1: 0.76, r: 0.04 }, { z: 0.8, w: 0.14, y0: 0.65, y1: 0.76, r: 0.04 }]), belly);
  // الحِلس والسرج
  for (let i = 0; i < 6; i++) k.add(loft([{ z: 0.16 + i * 0.085, w: 0.262, y0: 0.82, y1: 1.185, r: 0.2 }, { z: 0.245 + i * 0.085, w: 0.262, y0: 0.82, y1: 1.185, r: 0.2 }], false, 5), [0xb8264f, 0xe0b04a, 0x176f69, 0xf0ebdf, 0x176f69, 0xb8264f][i]!);
  k.add(new THREE.TorusGeometry(0.25, 0.035, 6, 16), hide, { p: [0, 0.98, 0.98], r: [0.25, 0, 0], s: [0.9, 1.1, 1] });
  for (const s of [1, -1]) { k.cyl(0.028, 0.032, 1.95, 0x9a7850, { p: [s * 0.4, 0.82, 0.28], r: [Math.PI / 2 - 0.05, 0, s * 0.07] }, 7); k.cyl(0.012, 0.012, 0.3, hide, { p: [s * 0.32, 0.95, 0.42], r: [0, 0, s * 0.9] }, 5); }
  k.cyl(0.022, 0.014, 0.42, darkF, { p: [0, 0.86, -0.4], r: [0.28, 0, 0] }, 6).ball(0.045, darkF, { p: [0, 0.64, -0.46], s: [0.8, 1.7, 0.8] }, 7, 5);
  k.box(0.86, 0.06, 0.06, 0x9a7850, { p: [0, 0.74, -0.66] });
  const leg = new Kit(); leg.add(turned([[0.035, -0.68], [0.04, -0.45], [0.05, -0.38], [0.045, -0.3], [0.085, 0.0], [0.05, 0.1]], 1.25, 8), fur).cyl(0.045, 0.055, 0.07, 0x2f2924, { p: [0, -0.705, 0.012] }, 8).cyl(0.043, 0.043, 0.1, belly, { p: [0, -0.62, 0] }, 8);
  // الرأس من مفصل الرقبة
  const h = new Kit(); h.add(loft([{ z: -0.08, w: 0.11, y0: -0.2, y1: 0.12, r: 0.1 }, { z: 0.12, w: 0.095, y0: -0.12, y1: 0.12, r: 0.09 }, { z: 0.38, w: 0.075, y0: -0.09, y1: 0.09, r: 0.07 }], false, 4), fur, { p: [0, 0, 0], r: [-0.85, 0, 0] });
  h.add(loft([{ z: -0.1, w: 0.075, y0: -0.09, y1: 0.09, r: 0.07 }, { z: 0.02, w: 0.092, y0: -0.12, y1: 0.105, r: 0.08 }, { z: 0.2, w: 0.072, y0: -0.09, y1: 0.06, r: 0.06 }], false, 4), fur, { p: [0, 0.35, 0.32], r: [0.62, 0, 0] });
  h.add(loft([{ z: 0.17, w: 0.073, y0: -0.092, y1: 0.056, r: 0.06 }, { z: 0.36, w: 0.066, y0: -0.085, y1: 0.03, r: 0.055 }, { z: 0.42, w: 0.04, y0: -0.06, y1: 0.005, r: 0.03 }], false, 4), belly, { p: [0, 0.35, 0.32], r: [0.62, 0, 0] });
  for (const s of [1, -1]) {
    h.ball(0.05, fur, { p: [s * 0.075, 0.58, 0.24], s: [0.62, 3.1, 0.42], r: [-0.12, 0, s * -0.3] }, 8, 7).ball(0.035, 0xc9a692, { p: [s * 0.08, 0.585, 0.255], s: [0.5, 3, 0.4], r: [-0.12, 0, s * -0.3] }, 7, 6);
    h.ball(0.03, belly, { p: [s * 0.074, 0.385, 0.38], s: [0.6, 1, 1] }, 7, 5).ball(0.02, 0x1d1613, { p: [s * 0.083, 0.385, 0.385] }, 7, 5).ball(0.01, 0x3a2c25, { p: [s * 0.035, 0.13, 0.665] }, 5, 4);
    h.cyl(0.008, 0.008, 0.34, hide, { p: [s * 0.082, 0.27, 0.45], r: [-1.0, 0, 0] }, 5);
  }
  for (let i = 0; i < 7; i++) h.box(0.025, 0.09, 0.06, darkF, { p: [0, 0.14 + i * 0.062, 0.01 + i * 0.035], r: [-0.7, 0, 0] });
  h.ball(0.03, 0x2f6fa3, { p: [0, 0.44, 0.475] }, 8, 6).ball(0.017, 0xf4f1e8, { p: [0, 0.441, 0.492] }, 6, 5).add(new THREE.TorusGeometry(0.085, 0.01, 5, 12), hide, { p: [0, 0.2, 0.53], r: [-0.95, 0, 0] });
  for (let i = 0; i < 5; i++) h.ball(0.02, [0xb8264f, 0xe0b04a][i % 2]!, { p: [(i - 2) * 0.045, 0.02 - Math.abs(i - 2) * -0.02, 0.2] }, 6, 5);
  return { keep: [k.build()], hide: [], glass: null, wheels: [], eye: [0.0, 1.72, -0.92], onTrailer: true, view: 'reins', door: null, blob: [1.3, 2.6, 0.4], donkey: { leg: leg.build(), head: h.build() } };
}
export function shape(id: VehicleId): Shape {
  if (id === 'double') return doubleCab(); if (id === 'van') return van(); if (id === 'tuktuk') return tuktuk(); if (id === 'tractor') return tractor(); if (id === 'truck') return lorry(false); if (id === 'reefer') return lorry(true); if (id === 'donkey') return donkey();
  const m = pickup(); return { keep: [m.body], hide: [m.top, m.cabin], glass: m.glass, wheels: car(0.87, 3.05), eye: [0.36, 1.44, 1.3], view: 'cab', door: [0.936, 0.75, 1.6, 0.92], blob: [3.3, 7.2, 1.4] };
}
/** سائق أو سائقة جالسان، والأصل عند العينين. */
export function driver(who: 'man' | 'woman', vest: number) {
  const k = new Kit(), skin = who === 'man' ? 0xb98660 : 0xcb9d79, shirt = who === 'man' ? 0x4a6076 : 0x6d4a58;
  k.add(turned([[0, -0.144], [0.045, -0.136], [0.078, -0.09], [0.097, -0.014], [0.1, 0.036], [0.082, 0.086], [0.045, 0.116], [0, 0.124]], 1.1, 12), skin);
  for (const s of [1, -1]) k.ball(0.0125, 0x2a1c14, { p: [s * 0.038, 0, 0.095], s: [1.2, 1, 0.6] }, 5, 4); k.ball(0.018, skin, { p: [0, -0.026, 0.11] }, 5, 4).cyl(0.05, 0.058, 0.12, skin, { p: [0, -0.18, 0] }, 9);
  if (who === 'man') { k.add(new THREE.SphereGeometry(0.115, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.46), vest, { p: [0, 0.02, 0], s: [1, 1, 1.12] }).box(0.16, 0.012, 0.1, vest, { p: [0, 0.03, 0.15], r: [0.18, 0, 0] }).add(new THREE.SphereGeometry(0.108, 10, 5, Math.PI, Math.PI, Math.PI * 0.4, Math.PI * 0.28), 0x2a1e17, { s: [1, 1, 1.12] }); k.add(turned([[0, -0.151], [0.05, -0.142], [0.084, -0.092], [0.09, -0.06]], 1.1, 12), 0x33261e, { p: [0, -0.002, 0.006] }); }
  else { const c = 0xe0b9a4; k.add(new THREE.SphereGeometry(0.122, 12, 8, Math.PI * 0.86, Math.PI * 1.28, 0, Math.PI * 0.86), c, { p: [0, -0.002, -0.012], s: [0.98, 1.16, 1.1] }).add(new THREE.SphereGeometry(0.12, 12, 4, 0, Math.PI * 2, 0, Math.PI * 0.32), c, { p: [0, 0.01, 0.006], s: [0.98, 1.13, 1.1] }).add(turned([[0.2, -0.3], [0.185, -0.22], [0.115, -0.155], [0.092, -0.11], [0.098, -0.08]], 0.82, 12), c); }
  k.add(turned([[0.17, -0.74], [0.18, -0.6], [0.2, -0.32], [0.185, -0.23], [0.06, -0.15]], 0.66, 12), shirt).add(turned([[0.19, -0.72], [0.195, -0.55], [0.22, -0.33], [0.2, -0.24], [0.1, -0.175]], 0.69, 12), vest);
  for (const y of [-0.6, -0.46]) k.add(turned([[0.206, y], [0.21, y + 0.04]], 0.7, 12), 0xe8e6d8);
  for (const s of [1, -1]) {
    k.cyl(0.05, 0.045, 0.3, shirt, { p: [s * 0.225, -0.4, 0.05], r: [-0.45, 0, s * 0.15] }, 7).cyl(0.04, 0.034, 0.32, shirt, { p: [s * 0.19, -0.47, 0.25], r: [-1.75, 0, s * 0.3] }, 7).ball(0.042, skin, { p: [s * 0.15, -0.43, 0.42] }, 7, 5);
    k.cyl(0.085, 0.07, 0.42, 0x3b3f47, { p: [s * 0.1, -0.74, 0.2], r: [Math.PI / 2, 0, 0] }, 8).cyl(0.065, 0.05, 0.4, 0x3b3f47, { p: [s * 0.1, -0.93, 0.42], r: [-0.12, 0, 0] }, 8).rbox(0.09, 0.08, 0.24, 0.03, 0x38302a, { p: [s * 0.1, -1.13, 0.5] });
  }
  return k.build();
}
/** مقود أو جادون أو رسن حسب المركبة. */
export function handlebar() { const k = new Kit(); k.cyl(0.016, 0.016, 0.62, 0x8d8f8b, { r: [0, 0, Math.PI / 2] }, 8); for (const s of [1, -1]) k.cyl(0.024, 0.024, 0.13, dark, { p: [s * 0.27, 0, 0], r: [0, 0, Math.PI / 2] }, 8); k.rbox(0.2, 0.08, 0.1, 0.02, 0x3b3733, { p: [0, 0.03, 0.03] }).cyl(0.03, 0.03, 0.4, dark, { p: [0, -0.2, 0.06], r: [0.3, 0, 0] }, 8); return k.build(); }
