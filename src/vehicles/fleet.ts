import * as THREE from 'three';
import { Kit, loft, turned } from '../world/build';
import type { VehicleId } from '../data/vehicles';
import { donkeyParts } from './donkey';
import { gap, hull, light, plate, well, type Rib } from './autobody';
import { chrome, dark, lamp, pickup } from './models';
import { trafficModel } from './street';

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
  // باب خلفي وواقي أمامي ودرجات جانبية وبوق هواء
  for (const s of [1, -1]) { x.box(0.008, 0.62, 0.011, dark, { p: [s * 0.931, 0.78, 1.95] }).rbox(0.03, 0.035, 0.16, 0.012, dark, { p: [s * 0.936, 0.97, 2.1] }).box(0.05, 0.62, 0.1, 0x9fb0ad, { p: [s * 0.795, 1.38, 1.95], r: [0, 0, s * 0.27] }); x.cyl(0.032, 0.032, 0.56, dark, { p: [s * 0.42, 0.74, 4.55] }, 10).cyl(0.03, 0.03, 0.3, dark, { p: [s * 0.62, 0.87, 4.5], r: [0, 0, s * 0.75] }, 8).cyl(0.045, 0.045, 2.0, dark, { p: [s * 1.0, 0.42, 1.95], r: [Math.PI / 2, 0, 0] }, 10); light(x, s * 0.26, 1.03, 4.58, 0.1, 0.13, 0xf3ecd2, 0, true); }
  x.cyl(0.032, 0.032, 1.12, dark, { p: [0, 0.96, 4.55], r: [0, 0, Math.PI / 2] }, 10).cyl(0.028, 0.028, 1.3, dark, { p: [0, 0.6, 4.55], r: [0, 0, Math.PI / 2] }, 10).cyl(0.04, 0.04, 0.95, dark, { p: [0.98, 1.4, 2.72] }, 8).rbox(0.09, 0.12, 0.12, 0.03, dark, { p: [0.98, 1.88, 2.75] });
  for (const q of [m.body, m.top, m.glass, m.cabin]) stretch(q, 0.95, 1.9, 0.5);
  return { keep: [m.body, x.build()], hide: [m.top, m.cabin], glass: m.glass, wheels: car(0.87, 3.55, 0.4), eye: [0.36, 1.44, 1.8], view: 'cab', door: [0.94, 0.75, 1.55, 0.92], blob: [3.3, 7.8, 1.6] };
}
function van(): Shape {
  const m = trafficModel('van', false), dz = 1.35, x = new Kit(); m.body.translate(0, 0, dz); m.glass.translate(0, 0, dz);
  { const c = m.body.attributes.color!, a = new THREE.Color(0xffffff), b = new THREE.Color(0xe7e4d8); for (let i = 0; i < c.count; i++) if (c.getX(i) === a.r && c.getY(i) === a.g && c.getZ(i) === a.b) c.setXYZ(i, b.r, b.g, b.b); }
  for (const s of [1, -1]) x.cyl(0.02, 0.02, 2.8, dark, { p: [s * 0.62, 2.12, 0.6], r: [Math.PI / 2, 0, 0] }, 6);
  for (let i = 0; i < 5; i++) x.cyl(0.018, 0.018, 1.24, dark, { p: [0, 2.12, -0.7 + i * 0.66], r: [0, 0, Math.PI / 2] }, 6);
  x.rbox(0.9, 0.24, 1.0, 0.06, 0x2f7f78, { p: [0.05, 2.26, 0.2] }).cyl(0.09, 0.09, 1.0, 0xd8cdb4, { p: [-0.5, 2.23, 0.9], r: [Math.PI / 2, 0, 0] }, 8);
  x.box(1.66, 0.56, 3.6, 0x2a2623, { p: [0, 0.86, 1.2] }).rbox(1.5, 0.6, 0.14, 0.06, 0x4c4640, { p: [0, 1.4, 1.95], r: [-0.1, 0, 0] }).rbox(1.6, 0.18, 0.4, 0.05, 0x38332f, { p: [0, 1.12, 2.95] });
  return { keep: [], hide: [m.body, x.build()], glass: m.glass, wheels: car(0.84, 2.77, 0.35), eye: [0.36, 1.6, 2.2], view: 'cab', door: [0.9, 0.86, 0.75, 0.62], blob: [3.1, 6.6, 1.3] };
}
function tuktuk(): Shape {
  const m = trafficModel('tuktuk', false), dz = 0.85, x = new Kit(); m.body.translate(0, 0, dz); m.glass.translate(0, 0, dz);
  const c = m.body.attributes.color!, b = new THREE.Color(0x2b6f9e); for (let i = 0; i < c.count; i++) if (c.getX(i) === 1 && c.getY(i) === 1 && c.getZ(i) === 1) c.setXYZ(i, b.r, b.g, b.b);
  // شراشيب على حافة السقف وشوكة العجلة الأمامية
  for (let i = 0; i < 14; i++) x.box(0.05, 0.09, 0.012, [0xe0b04a, 0xb8264f, 0xf0ebdf][i % 3]!, { p: [-0.56 + i * 0.086, 1.745, 1.875] });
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
  const h = hull([
    { z: 2.36, w: Wc, sill: 0.62, belt: 1.44, top: 2.27, wt: 0.88, up: true }, { z: 2.62, w: Wc, sill: 0.6, belt: 1.44, top: 2.31, wt: 0.89, up: true, s: true }, { z: 3.4, w: Wc, sill: 0.6, belt: 1.44, top: 2.3, wt: 0.88, up: true, t: true, s: true }, { z: 3.72, w: Wc, sill: 0.6, belt: 1.42, top: 1.86, wt: 0.89, up: true, t: true, s: true }, { z: 3.94, w: 0.97, sill: 0.6, belt: 1.38, top: 1.45, wt: 0.88 }, { z: 4.03, w: 0.94, sill: 0.62, belt: 1.32, top: 1.37, wt: 0.82 }] satisfies Rib[], [{ z: 3, y: 0.47, r: 0.53 }], { flare: 0.03 });
  cab.add(h.low, c).add(h.up!, c); g.add(h.glass!, 0xffffff); well(cab, 0.975, 0.47, 3, 0.525, 0.4); for (const z of [2.5, 3.5]) gap(cab, h.at, z, 0.06);
  cab.box(1.8, 0.72, 1.4, 0x2a2623, { p: [0, 1.06, 3.12] }).rbox(1.6, 0.75, 0.14, 0.06, 0x4c4640, { p: [0, 1.75, 2.6], r: [-0.1, 0, 0] }).rbox(1.7, 0.16, 0.36, 0.05, 0x38332f, { p: [0, 1.45, 3.62] }).add(new THREE.TorusGeometry(0.22, 0.016, 6, 20), 0x1f1c1a, { p: [0.42, 1.62, 3.45], r: [-0.7, 0, 0] });
  for (const s of [1, -1]) {
    cab.rbox(0.03, 0.04, 0.17, 0.012, dark, { p: [s * 0.986, 1.3, 2.66] }).rbox(0.11, 0.36, 0.17, 0.04, dark, { p: [s * 1.15, 1.85, 3.66] }).cyl(0.013, 0.013, 0.3, dark, { p: [s * 1.02, 2.05, 3.62], r: [0, 0, Math.PI / 2] }, 6).cyl(0.013, 0.013, 0.24, dark, { p: [s * 1.04, 1.66, 3.64], r: [0, 0, Math.PI / 2] }, 6);
    light(cab, s * 0.66, 0.86, 4.035, 0.27, 0.19, 0xf8f0d8, 0.08); light(cab, s * 0.88, 0.86, 3.99, 0.08, 0.18, 0xd9822c, 0.7); cab.box(0.3, 0.05, 0.42, dark, { p: [s * 0.84, 0.46, 2.36] }).box(0.6, 0.014, 0.018, dark, { p: [s * 0.36 - 0.05, 1.49, 3.95], r: [0, 0.08, 0.04] });
    cab.cyl(0.03, 0.03, 0.05, 0xd9822c, { p: [s * 0.62, 2.33, 3.3] }, 8);
  }
  cab.rbox(1.0, 0.3, 0.05, 0.03, dark, { p: [0, 1.1, 4.02] }); for (let i = 0; i < 5; i++) cab.box(0.96, 0.018, 0.04, chrome, { p: [0, 1.0 + i * 0.05, 4.04] });
  cab.rbox(1.96, 0.24, 0.2, 0.06, 0x55534e, { p: [0, 0.58, 4.0] }).add(loft([{ z: 3.36, w: 0.86, y0: 2.3, y1: 2.34, r: 0.01 }, { z: 3.72, w: 0.86, y0: 2.2, y1: 2.24, r: 0.01 }]), 0x26302f); plate(cab, 0.58, 4.105);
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
function donkey(): Shape {
  const d = donkeyParts(); return { keep: [d.body], hide: [], glass: null, wheels: [], eye: [0.0, 1.72, -0.92], onTrailer: true, view: 'reins', door: null, blob: [1.3, 2.6, 0.4], donkey: d };
}
export function shape(id: VehicleId): Shape {
  if (id === 'double') return doubleCab(); if (id === 'van') return van(); if (id === 'tuktuk') return tuktuk(); if (id === 'tractor') return tractor(); if (id === 'truck') return lorry(false); if (id === 'reefer') return lorry(true); if (id === 'donkey') return donkey();
  const m = pickup(); return { keep: [m.body], hide: [m.top, m.cabin], glass: m.glass, wheels: car(0.87, 3.05), eye: [0.36, 1.44, 1.3], view: 'cab', door: [0.936, 0.75, 1.6, 0.92], blob: [3.3, 7.2, 1.4] };
}
/** مقود أو جادون أو رسن حسب المركبة. */
export function handlebar() { const k = new Kit(); k.cyl(0.016, 0.016, 0.62, 0x8d8f8b, { r: [0, 0, Math.PI / 2] }, 8); for (const s of [1, -1]) k.cyl(0.024, 0.024, 0.13, dark, { p: [s * 0.27, 0, 0], r: [0, 0, Math.PI / 2] }, 8); k.rbox(0.2, 0.08, 0.1, 0.02, 0x3b3733, { p: [0, 0.03, 0.03] }).cyl(0.03, 0.03, 0.4, dark, { p: [0, -0.2, 0.06], r: [0.3, 0, 0] }, 8); return k.build(); }
