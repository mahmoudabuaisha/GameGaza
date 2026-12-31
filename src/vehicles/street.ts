import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit, loft } from '../world/build';
import { belongings } from '../world/shelters';
import { gap, hull, light, plate, rim, well, type Rib } from './autobody';
import { donkeyParts } from './donkey';
import { driver } from './driver';

export type TrafficKind = 'sedan' | 'van' | 'tuktuk' | 'cart' | 'moving';
const dark = 0x1f1e1d, trim = 0x35332f, chrome = 0xb9b8b2;

/** نسخة البعيد: نفس مقاطع الهيكل وزجاجه بلا تفاصيل، فتبقى الخطوط نظيفة. */
function far(k: Kit, ribs: Rib[], c: number, x: number, zs: number[], r: number, end: number, lampY: number, extra?: () => void) {
  const h = hull(ribs, [], { lite: true }); k.add(h.low, c).add(h.up!, c).add(h.glass!, 0x2f3d43);
  for (const z of zs) for (const s of [1, -1]) k.cyl(r * 1.16, r * 1.16, 0.02, 0x141210, { p: [s * (x + 0.095), r + 0.01, z], r: [0, 0, Math.PI / 2] }, 12).cyl(r, r, 0.19, 0x2a2826, { p: [s * (x + 0.02), r, z], r: [0, 0, Math.PI / 2] }, 12).cyl(r * 0.55, r * 0.55, 0.2, 0x9a978f, { p: [s * (x + 0.02), r, z], r: [0, 0, Math.PI / 2] }, 8);
  for (const s of [1, -1]) k.box(0.25, 0.13, 0.03, 0xf0ead6, { p: [s * 0.57, lampY, end - 0.01] }).box(0.25, 0.14, 0.03, 0xa8241c, { p: [s * 0.6, lampY + 0.09, -end + 0.01] }); for (const s of [1, -1]) k.box(1.6, 0.13, 0.12, trim, { p: [0, 0.46, s * end] }); k.box(0.7, 0.11, 0.03, dark, { p: [0, lampY, end - 0.005] });
  extra?.();
}
/** مرسيدس قديمة بأربعة أبواب: سيارة الأجرة المعروفة في الشارع. */
function sedan(k: Kit, g: Kit, c: number, lite: boolean) {
  const W = 0.86, B = 0.9, ribs: Rib[] = [
    { z: -2.16, w: 0.76, sill: 0.42, belt: 0.82, top: 0.85, wt: 0.6 }, { z: -2.1, w: 0.82, sill: 0.34, belt: 0.87, top: 0.92, wt: 0.68 }, { z: -1.88, w: W, sill: 0.28, belt: 0.895, top: 0.95, wt: 0.72 }, { z: -1.34, w: W, sill: 0.27, belt: B, top: 0.965, wt: 0.74, t: true, up: true },
    { z: -0.86, w: W, sill: 0.27, belt: B, top: 1.37, wt: 0.63, up: true, s: true }, { z: -0.74, w: W, sill: 0.27, belt: B, top: 1.395, wt: 0.63, up: true, s: true }, { z: -0.12, w: W, sill: 0.27, belt: B, top: 1.41, wt: 0.635, up: true }, { z: -0.04, w: W, sill: 0.27, belt: B, top: 1.41, wt: 0.635, up: true, s: true },
    { z: 0.42, w: W, sill: 0.27, belt: B, top: 1.385, wt: 0.63, up: true, t: true, s: true }, { z: 0.86, w: W, sill: 0.27, belt: B, top: 1.085, wt: 0.7, up: true, t: true, s: true }, { z: 1.08, w: W, sill: 0.27, belt: 0.895, top: 0.93, wt: 0.74 }, { z: 1.9, w: 0.84, sill: 0.29, belt: 0.8, top: 0.85, wt: 0.7 }, { z: 2.1, w: 0.81, sill: 0.34, belt: 0.74, top: 0.79, wt: 0.66 }, { z: 2.16, w: 0.76, sill: 0.42, belt: 0.7, top: 0.74, wt: 0.6 }];
  if (lite) return far(k, ribs, c, 0.765, [1.32, -1.28], 0.315, 2.17, 0.635, () => { [0xb45b56, 0x4d7590, 0xc9b68c].forEach((q, i) => k.box(0.94, 0.12, 1.25, q, { p: [0, 1.525 + i * 0.12, -0.25] })); k.box(0.45, 0.22, 0.36, 0x8a7a5e, { p: [0.1, 1.94, -0.35] }); });
  const h = hull(ribs, [{ z: 1.32, y: 0.32, r: 0.37 }, { z: -1.28, y: 0.32, r: 0.37 }]); k.add(h.low, c).add(h.up!, c); g.add(h.glass!, 0xffffff);
  for (const z of [1.32, -1.28]) well(k, 0.85, 0.32, z, 0.365);
  k.box(1.4, 0.06, 3.9, dark, { p: [0, 0.29, 0] });
  for (const z of [0.86, -0.08, -0.9]) gap(k, h.at, z, 0.06); gap(k, h.at, 1.03, 0.5); for (const s of [1, -1]) {
    k.box(0.02, 0.045, 3.1, trim, { p: [s * 0.866, 0.56, 0] }).box(0.014, 0.014, 2.3, chrome, { p: [s * 0.826, 0.905, -0.24] });
    for (const z of [0.05, -0.76]) k.rbox(0.03, 0.03, 0.14, 0.01, chrome, { p: [s * 0.866, 0.79, z] });
    k.rbox(0.13, 0.1, 0.07, 0.025, dark, { p: [s * 0.95, 0.97, 0.68] }).box(0.09, 0.02, 0.03, dark, { p: [s * 0.88, 0.93, 0.68] });
    light(k, s * 0.56, 0.635, 2.145, 0.25, 0.125, 0xf6efd8, 0.12); light(k, s * 0.755, 0.635, 2.1, 0.07, 0.12, 0xd9822c, 0.6); light(k, s * 0.6, 0.72, -2.15, 0.27, 0.14, 0xa8241c, 0.12); k.box(0.07, 0.13, 0.03, 0xd9822c, { p: [s * 0.6, 0.72, -2.168] });
  }
  k.rbox(0.72, 0.15, 0.05, 0.02, chrome, { p: [0, 0.635, 2.15] }).box(0.66, 0.11, 0.05, dark, { p: [0, 0.635, 2.158] }); for (let i = 0; i < 2; i++) k.box(0.64, 0.014, 0.05, chrome, { p: [0, 0.615 + i * 0.04, 2.166] }); k.box(0.012, 0.12, 0.052, chrome, { p: [0, 0.635, 2.166] });
  for (const z of [2.17, -2.18]) { k.rbox(1.62, 0.13, 0.13, 0.045, trim, { p: [0, 0.455, z] }).box(1.5, 0.018, 0.012, chrome, { p: [0, 0.485, z + Math.sign(z) * 0.065] }); plate(k, z > 0 ? 0.43 : 0.6, z + Math.sign(z) * (z > 0 ? 0.072 : -0.012)); }
  for (const s of [1, -1]) k.box(0.42, 0.01, 0.014, dark, { p: [s * 0.25 - 0.05, 0.965, 1.0], r: [0, 0.12, 0] });
  k.cyl(0.004, 0.004, 0.5, dark, { p: [-0.6, 1.1, 1.2], r: [-0.2, 0, 0] }, 4).cyl(0.022, 0.022, 0.12, 0x6b675f, { p: [0.45, 0.32, -2.2], r: [Math.PI / 2, 0, 0] }, 7);
  for (const z of [-0.62, 0.12]) k.box(1.24, 0.025, 0.035, 0x77736a, { p: [0, 1.45, z] });
  [0xb45b56, 0x4d7590, 0xc9b68c].forEach((q, i) => k.rbox(0.96 - i * 0.05, 0.12, 1.3 - i * 0.1, 0.05, q, { p: [(i % 2) * 0.04, 1.525 + i * 0.12, -0.25], r: [0, i * 0.04 - 0.03, 0] })); k.rbox(0.5, 0.26, 0.4, 0.09, 0x8a7a5e, { p: [0.1, 1.95, -0.35], r: [0, 0.4, 0] }); for (const z of [-0.55, 0.1]) k.box(1.02, 0.012, 0.03, 0x57708a, { p: [0, 1.835, z] });
}
/** ميكروباص نقل ركاب بباب جرّار. */
function van(k: Kit, g: Kit, c: number, lite: boolean) {
  const W = 0.885, ribs: Rib[] = [
    { z: -2.22, w: 0.85, sill: 0.4, belt: 1.12, top: 1.93, wt: 0.77, up: true }, { z: -2.16, w: 0.88, sill: 0.35, belt: 1.13, top: 1.98, wt: 0.8, up: true }, { z: -1.98, w: W, sill: 0.33, belt: 1.13, top: 2.0, wt: 0.81, up: true, s: true }, { z: -1.1, w: W, sill: 0.33, belt: 1.13, top: 2.02, wt: 0.81, up: true }, { z: -1.0, w: W, sill: 0.33, belt: 1.13, top: 2.02, wt: 0.81, up: true, s: true }, { z: -0.12, w: W, sill: 0.33, belt: 1.13, top: 2.02, wt: 0.81, up: true }, { z: -0.02, w: W, sill: 0.33, belt: 1.13, top: 2.02, wt: 0.81, up: true, s: true }, { z: 0.26, w: W, sill: 0.33, belt: 1.13, top: 2.02, wt: 0.81, up: true }, { z: 0.36, w: W, sill: 0.33, belt: 1.13, top: 2.01, wt: 0.81, up: true, s: true },
    { z: 1.12, w: W, sill: 0.33, belt: 1.13, top: 1.95, wt: 0.79, up: true, t: true, s: true }, { z: 1.5, w: W, sill: 0.33, belt: 1.1, top: 1.54, wt: 0.79, up: true, t: true, s: true }, { z: 1.84, w: W, sill: 0.33, belt: 1.05, top: 1.12, wt: 0.77 }, { z: 2.1, w: 0.865, sill: 0.35, belt: 0.93, top: 0.99, wt: 0.72 }, { z: 2.22, w: 0.8, sill: 0.42, belt: 0.84, top: 0.88, wt: 0.64 }];
  if (lite) return far(k, ribs, c, 0.785, [1.42, -1.35], 0.335, 2.23, 0.735);
  const h = hull(ribs, [{ z: 1.42, y: 0.34, r: 0.41 }, { z: -1.35, y: 0.34, r: 0.41 }]); k.add(h.low, c).add(h.up!, c); g.add(h.glass!, 0xffffff);
  for (const z of [1.42, -1.35]) well(k, 0.875, 0.34, z, 0.405); k.box(1.5, 0.06, 4.0, dark, { p: [0, 0.35, 0] });
  for (const z of [0.3, 1.02, -1.05]) gap(k, h.at, z, 0.05); g.box(1.3, 0.52, 0.012, 0xffffff, { p: [0, 1.56, -2.2], r: [0.07, 0, 0] }); k.box(0.012, 1.45, 0.012, dark, { p: [0, 1.18, -2.224] }).box(1.36, 0.58, 0.01, dark, { p: [0, 1.56, -2.194], r: [0.07, 0, 0] });
  for (const s of [1, -1]) {
    k.box(0.016, 0.05, 3.6, trim, { p: [s * 0.888, 0.62, -0.25] }).box(0.014, 0.035, 1.8, trim, { p: [s * 0.86, 1.1, -1.2] }).rbox(0.03, 0.035, 0.15, 0.012, dark, { p: [s * 0.895, 1.0, 0.44] }).rbox(0.03, 0.12, 0.035, 0.012, dark, { p: [s * 0.895, 0.95, 0.2] });
    k.rbox(0.13, 0.22, 0.08, 0.03, dark, { p: [s * 1.02, 1.3, 1.36] }).box(0.12, 0.025, 0.03, dark, { p: [s * 0.92, 1.24, 1.34] });
    light(k, s * 0.6, 0.735, 2.2, 0.26, 0.17, 0xf6efd8, 0.25); light(k, s * 0.8, 0.735, 2.13, 0.06, 0.16, 0xd9822c, 0.8); light(k, s * 0.79, 0.94, -2.215, 0.09, 0.36, 0xa8241c); k.box(0.09, 0.08, 0.03, 0xd9822c, { p: [s * 0.79, 0.98, -2.236] });
  }
  k.rbox(0.8, 0.13, 0.04, 0.02, dark, { p: [0, 0.74, 2.215] }); for (let i = 0; i < 2; i++) k.box(0.76, 0.014, 0.04, chrome, { p: [0, 0.705 + i * 0.035, 2.224] });
  for (const z of [2.2, -2.23]) { k.rbox(1.7, 0.17, 0.15, 0.05, trim, { p: [0, 0.47, z] }); plate(k, z > 0 ? 0.47 : 0.66, z + Math.sign(z) * (z > 0 ? 0.082 : 0)); }
  for (const s of [1, -1]) k.box(0.55, 0.012, 0.015, dark, { p: [s * 0.3 - 0.05, 1.135, 1.87], r: [0, 0.1, 0.02] });
}
/** تكتوك شحن بثلاث عجلات. */
function tuktuk(k: Kit, g: Kit, c: number) {
  // واجهة منحنية ورفرف وجادون وهيكل أنابيب
  k.add(loft([{ z: 0.92, w: 0.5, wt: 0.46, y0: 0.42, y1: 1.08, r: 0.06 }, { z: 1.0, w: 0.49, wt: 0.44, y0: 0.42, y1: 1.12, r: 0.1 }, { z: 1.12, w: 0.4, wt: 0.34, y0: 0.5, y1: 1.08, r: 0.14 }, { z: 1.2, w: 0.26, wt: 0.22, y0: 0.62, y1: 0.98, r: 0.12 }], false, 4), c).add(loft([{ z: -0.18, w: 0.5, y0: 0.4, y1: 0.47, r: 0.02 }, { z: 0.95, w: 0.48, y0: 0.4, y1: 0.47, r: 0.02 }]), 0x4a4742);
  k.add(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 14, 1, true, -0.2, 2.5), c, { p: [0, 0.3, 1.05], r: [0, 0, Math.PI / 2] });
  for (const s of [1, -1]) {
    k.cyl(0.018, 0.018, 0.78, dark, { p: [s * 0.46, 1.44, 0.9], r: [-0.16, 0, 0] }, 7).cyl(0.018, 0.018, 1.36, dark, { p: [s * 0.54, 1.14, -0.17] }, 7).cyl(0.016, 0.016, 1.05, dark, { p: [s * 0.52, 1.8, 0.33], r: [Math.PI / 2, 0, 0] }, 6);
    k.cyl(0.016, 0.02, 0.52, 0x77736a, { p: [s * 0.09, 0.52, 1.06], r: [-0.22, 0, 0] }, 6); light(k, s * 0.34, 0.82, 1.13, 0.05, 0.08, 0xd9822c, 0.6); k.rbox(0.05, 0.13, 0.1, 0.02, dark, { p: [s * 0.62, 1.32, 0.95] }).cyl(0.008, 0.008, 0.2, dark, { p: [s * 0.54, 1.28, 0.95], r: [0, 0, 1.2] }, 5);
    // صندوق بألواح مضلّعة ورفارف خلفية
    k.box(0.03, 0.32, 1.36, c, { p: [s * 0.62, 0.87, -0.86] }).box(0.05, 0.03, 1.4, trim, { p: [s * 0.62, 1.035, -0.86] }); for (let i = 0; i < 6; i++) k.box(0.022, 0.28, 0.035, c, { p: [s * 0.638, 0.87, -0.32 - i * 0.215] });
    k.add(new THREE.CylinderGeometry(0.34, 0.34, 0.17, 12, 1, true, -Math.PI / 2, Math.PI), trim, { p: [s * 0.62, 0.3, -0.85], r: [0, 0, Math.PI / 2] }); light(k, s * 0.52, 0.62, -1.56, 0.12, 0.08, 0xa8241c);
  }
  light(k, 0, 0.84, 1.205, 0.16, 0.17, 0xf6efd8, 0, true); k.box(0.94, 0.02, 0.02, dark, { p: [0, 1.8, 0.86] }).box(0.94, 0.02, 0.02, dark, { p: [0, 1.1, 0.97] });
  k.add(loft([{ z: -0.32, w: 0.6, wt: 0.56, y0: 1.79, y1: 1.83, r: 0.015 }, { z: 0.35, w: 0.62, wt: 0.55, y0: 1.8, y1: 1.88, r: 0.03 }, { z: 1.02, w: 0.58, wt: 0.54, y0: 1.78, y1: 1.82, r: 0.015 }]), c);
  k.box(1.24, 0.05, 1.4, 0x6c6963, { p: [0, 0.7, -0.86] }).box(1.24, 0.32, 0.03, c, { p: [0, 0.87, -0.17] }).box(1.24, 0.32, 0.03, c, { p: [0, 0.87, -1.54] }).cyl(0.045, 0.045, 1.2, dark, { p: [0, 0.3, -0.85], r: [0, 0, Math.PI / 2] }, 7).box(0.5, 0.12, 1.3, dark, { p: [0, 0.6, -0.8] });
  k.rbox(0.86, 0.12, 0.34, 0.05, 0x2f2a27, { p: [0, 0.84, 0.08] }).rbox(0.86, 0.3, 0.08, 0.03, 0x2f2a27, { p: [0, 1.06, -0.1] }).box(0.7, 0.36, 0.3, trim, { p: [0, 0.62, 0.08] }); plate(k, 0.66, -1.565);
  k.rbox(0.5, 0.36, 0.5, 0.03, 0x9c6b3e, { p: [0.25, 0.92, -0.7] }).rbox(0.45, 0.3, 0.5, 0.08, 0x5d8a4a, { p: [-0.28, 0.88, -1.05] });
  g.box(0.86, 0.62, 0.012, 0xffffff, { p: [0, 1.45, 0.91], r: [-0.16, 0, 0] });
}
/** كارة خضار أو عفش يجرّها حمار، وصاحبها قاعد عالطرف. */
function cart(k: Kit, moving: boolean) {
  const wood = [0x9a7850, 0xa9845a, 0x8a6a45]; for (let i = 0; i < 7; i++) k.box(0.178, 0.045, 2.02, wood[i % 3]!, { p: [-0.555 + i * 0.185, 0.775, -1.05] }); for (const z of [-0.25, -1.05, -1.85]) k.box(1.26, 0.07, 0.08, 0x7a5c3c, { p: [0, 0.72, z] });
  for (const s of [1, -1]) { for (let r = 0; r < 2; r++) k.box(0.028, 0.11, 2.02, r ? 0x2f7d5f : 0xe0b04a, { p: [s * 0.635, 0.86 + r * 0.125, -1.05] }); for (const z of [-0.12, -1.05, -1.98]) k.box(0.045, 0.3, 0.06, 0x7a5c3c, { p: [s * 0.655, 0.9, z] }); } k.box(1.28, 0.23, 0.028, 0x2f7d5f, { p: [0, 0.92, -2.06] }).cyl(0.035, 0.035, 1.3, 0x4a4742, { p: [0, 0.37, -1.05], r: [0, 0, Math.PI / 2] }, 7); for (const s of [1, -1]) k.box(0.06, 0.34, 0.3, 0x4a4742, { p: [s * 0.45, 0.55, -1.05] });
  if (moving) belongings(k, 0.8, -1.05); else for (let i = 0; i < 6; i++) { k.box(0.54, 0.2, 0.5, 0xbd9160, { p: [(i % 2) * 0.58 - 0.29, 0.91, -0.75 - Math.floor(i / 2) * 0.54] }); for (let j = 0; j < 9; j++) k.ball(0.085, [0xc23a28, 0x5d8a3a, 0xe08a2c][i % 3]!, { p: [(i % 2) * 0.58 - 0.45 + (j % 3) * 0.16, 1.03 + (j === 4 ? 0.06 : 0), -0.91 - Math.floor(i / 2) * 0.54 + Math.floor(j / 3) * 0.16] }, 7, 5); }
}
/** `drive` لسيارات متحركة: معها سائق، وعجلات تدور وأرجل تمشي عبر الخاصية hub. */
export function trafficModel(kind: TrafficKind, wheels = true, drive = false, lite = false) {
  const k = new Kit(), g = new Kit(), c = 0xffffff, roll: [THREE.BufferGeometry, number, number, number][] = []; // الأبيض يُصبغ بلون كل نسخة
  const turn = (q: THREE.BufferGeometry, y = 0, z = 0, mode = 0) => roll.push([q, y, z, mode]);
  const set = (x: number, z: number, r: number, w = 0.19, cap = false) => { for (const s of x ? [1, -1] : [1]) { const q = new Kit(); rim(q, s * (x || 0.0001), z, r, w, cap); turn(q.build(), r, z, 1); } };
  if (kind === 'sedan') { sedan(k, g, c, lite); if (wheels && !lite) for (const z of [1.32, -1.28]) set(0.765, z, 0.315, 0.19, true); }
  else if (kind === 'van') { van(k, g, c, lite); if (wheels && !lite) for (const z of [1.42, -1.35]) set(0.785, z, 0.335, 0.2); }
  else if (kind === 'tuktuk') { tuktuk(k, g, c); if (wheels) { k.put(driver('man', null, 0x3f5f78), { p: [0, 1.6, 0.05] }); set(0.62, -0.85, 0.28, 0.13); set(0, 1.05, 0.26, 0.12); } }
  else {
    cart(k, kind === 'moving'); g.box(0.01, 0.01, 0.01, 0xffffff, { p: [0, 0.8, -1] });
    k.put(driver('man', null, 0x6f7f5a), { p: [kind === 'moving' ? 0.3 : 0.1, 1.62, -0.32] }); set(0.72, -1.05, 0.37, 0.14);
    const d = donkeyParts(), z0 = 0.62; k.put(d.body, { p: [0, 0, z0] }).put(d.head, { p: [0, 1.0, z0 + 1.02], r: [0.1, 0, 0] });
    for (const [x, z, m] of [[0.13, 0, 2], [-0.13, 0, 3], [0.12, 0.92, 3], [-0.12, 0.92, 2]] as const) { const q = d.leg.clone(); q.translate(x, 0.74, z0 + z); turn(q, 0.74, z0 + z, m); }
  }
  if (!drive) for (const r of roll) k.put(r[0]);
  let body = k.build(); if (lite) return { body, glass: body };
  if (drive) { const all = [[body, 0, 0, 0] as const, ...roll]; for (const [q, y, z, m] of all) { const n = q.attributes.position!.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([y, z, m], i * 3); q.setAttribute('hub', new THREE.BufferAttribute(a, 3)); } body = mergeGeometries(all.map((r) => r[0])); }
  return { body, glass: g.build() };
}
