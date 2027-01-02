import { goods } from './goods';
import * as THREE from 'three';
import { dusty, gap, hull, light, plate, well, type Rib } from './autobody';
import { Kit, loft, turned, type Station } from '../world/build';
import type { ItemKind } from '../data/aid';

export const paint = () => dusty(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.1, clearcoat: 0.7, clearcoatRoughness: 0.16, envMapIntensity: 0.9 }));
export const matte = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
export const glass = () => new THREE.MeshStandardMaterial({ color: 0x1c282e, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.5, envMapIntensity: 1.6, depthWrite: false });

export const WHEEL_R = 0.37;
export function wheelGeometry() {
  const k = new Kit(), R: [number, number, number] = [0, 0, Math.PI / 2];
  // إطار بكتف مدوّر وأخاديد، ونقشة على الحافة
  k.add(turned([[0.215, -0.1], [0.235, -0.115], [0.31, -0.124], [0.35, -0.112], [0.366, -0.085], [0.369, -0.04], [0.358, -0.032], [0.37, -0.024], [0.37, 0.024], [0.358, 0.032], [0.369, 0.04], [0.366, 0.085], [0.35, 0.112], [0.31, 0.124], [0.235, 0.115], [0.215, 0.1]], 1, 22), 0x232120, { r: R });
  for (let i = 0; i < 22; i++) for (const s of [1, -1]) { const a = ((i + (s > 0 ? 0.5 : 0)) / 22) * Math.PI * 2; k.box(0.045, 0.012, 0.05, 0x1b1918, { p: [s * 0.098, Math.cos(a) * 0.362, Math.sin(a) * 0.362], r: [a, 0, 0] }); }
  k.cyl(0.2, 0.2, 0.12, 0x2a2826, { r: R }, 18);
  for (const s of [1, -1]) {
    k.add(new THREE.TorusGeometry(0.215, 0.013, 5, 20), 0xc3c0b7, { p: [s * 0.104, 0, 0], r: [0, Math.PI / 2, 0] }).add(turned([[0.205, 0], [0.185, -0.035], [0.12, -0.02], [0.075, 0.012], [0, 0.014]].reverse() as [number, number][], 1, 16), 0xaaa79e, { p: [s * 0.1, 0, 0], r: [0, 0, (-s * Math.PI) / 2] });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.cyl(0.021, 0.021, 0.012, 0x24211f, { p: [s * 0.078, Math.cos(a) * 0.152, Math.sin(a) * 0.152], r: R }, 6); }
    k.cyl(0.042, 0.05, 0.05, 0x86837b, { p: [s * 0.122, 0, 0], r: R }, 12); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; k.cyl(0.011, 0.011, 0.02, 0x5d5a54, { p: [s * 0.112, Math.cos(a) * 0.072, Math.sin(a) * 0.072], r: R }, 4); }
  }
  return k.build();
}

export const seam = 0x8f8d86, dark = 0x1f1e1d, chrome = 0xb9b8b2;
export function lamp(k: Kit, x: number, y: number, z: number, w: number, h: number, c: number, d = 0.06) { k.rbox(w + 0.05, h + 0.05, d * 0.8, 0.02, 0x5b5953, { p: [x, y, z - Math.sign(z) * 0.01] }).rbox(w, h, d, 0.02, c, { p: [x, y, z] }); }

/** البكب الأبيض: أصل الإحداثيات عند المحور الخلفي على الأرض، والمقدمة نحو ‎+z. */
export function pickup(white = 0xeceae2) {
  const W = 0.93;
  const body = new Kit(), top = new Kit(), glassKit = new Kit(), cabin = new Kit();
  const A = [{ z: 0, y: 0.4, r: 0.45 }, { z: 3.05, y: 0.4, r: 0.45 }];
  const cab: Rib[] = [
    { z: 0.95, w: W, sill: 0.42, belt: 1.1, top: 1.7, wt: 0.7, up: true }, { z: 1.08, w: W, sill: 0.42, belt: 1.1, top: 1.745, wt: 0.71, up: true, s: true }, { z: 1.84, w: W, sill: 0.42, belt: 1.1, top: 1.745, wt: 0.7, up: true, t: true, s: true }, { z: 2.24, w: W, sill: 0.42, belt: 1.1, top: 1.42, wt: 0.765, up: true, t: true, s: true }, { z: 2.58, w: W, sill: 0.42, belt: 1.09, top: 1.135, wt: 0.8 },
    { z: 3.4, w: W - 0.005, sill: 0.42, belt: 1.0, top: 1.075, wt: 0.77 }, { z: 3.74, w: W - 0.02, sill: 0.43, belt: 0.94, top: 1.01, wt: 0.74 }, { z: 3.86, w: 0.87, sill: 0.47, belt: 0.89, top: 0.94, wt: 0.68 }];
  const h = hull(cab, A, { flare: 0.028 }); body.add(h.low, white); top.add(h.up!, white); glassKit.add(h.glass!, 0xffffff);
  // الصندوق الخلفي بجدران حقيقية وأقواس عجلات
  const tray = hull([{ z: -1.18, w: W - 0.02, sill: 0.5, belt: 1.1, top: 1.1, wt: 0.8 }, { z: -1.1, w: W, sill: 0.46, belt: 1.1, top: 1.1, wt: 0.8 }, { z: 0.92, w: W, sill: 0.44, belt: 1.1, top: 1.1, wt: 0.8 }], A, { bed: true, flare: 0.028 }); body.add(tray.low, white);
  for (const s of [1, -1]) {
    body.box(0.02, 0.5, 2.06, 0xd2cfc5, { p: [s * 0.835, 0.84, -0.12] }).rbox(0.11, 0.045, 2.1, 0.018, dark, { p: [s * 0.865, 1.105, -0.12] }).rbox(0.2, 0.26, 0.9, 0.06, 0xc4c1b7, { p: [s * 0.74, 0.72, 0] });
    for (const z of [-1.02, -0.1, 0.8]) body.cyl(0.02, 0.02, 0.07, 0x55524c, { p: [s * 0.8, 1.05, z], r: [0, 0, Math.PI / 2] }, 7);
  }
  body.rbox(1.74, 0.56, 0.06, 0.02, white, { p: [0, 0.81, -1.17] }).box(1.3, 0.3, 0.012, 0xd6d3c9, { p: [0, 0.78, -1.203] }).rbox(0.2, 0.05, 0.03, 0.012, dark, { p: [0, 1.02, -1.205] });
  body.box(1.66, 0.05, 2.06, 0x6f6c66, { p: [0, 0.6, -0.12] }).box(1.68, 0.6, 0.05, white, { p: [0, 0.82, 0.92] });
  for (let i = 0; i < 9; i++) body.box(0.07, 0.025, 2.02, 0x5c5953, { p: [-0.6 + i * 0.15, 0.633, -0.12] });
  // إطار احتياط وعدّة في الصندوق
  body.add(turned([[0.2, -0.1], [0.31, -0.115], [0.355, -0.08], [0.365, 0], [0.355, 0.08], [0.31, 0.115], [0.2, 0.1]], 1, 20), 0x25221f, { p: [-0.36, 0.76, 0.42] }).cyl(0.2, 0.2, 0.1, 0x9c998f, { p: [-0.36, 0.76, 0.42] }, 14).cyl(0.05, 0.05, 0.13, 0x6d6a63, { p: [-0.36, 0.77, 0.42] }, 8);
  body.rbox(0.62, 0.3, 0.36, 0.03, 0x2f5d50, { p: [0.36, 0.79, 0.62] }).box(0.64, 0.02, 0.38, 0x274e43, { p: [0.36, 0.88, 0.62] }).box(0.09, 0.05, 0.02, chrome, { p: [0.36, 0.87, 0.435] });
  body.box(1.3, 0.12, 4.7, dark, { p: [0, 0.42, 1.35] }).cyl(0.03, 0.03, 0.9, 0x6b675f, { p: [-0.55, 0.36, -0.85], r: [Math.PI / 2, 0, 0] }, 7);
  for (const z of [0, 3.05]) well(body, W - 0.005, 0.4, z, 0.445, 0.36);
  // المقدمة: شبك وفوانيس ومصد
  body.rbox(1.0, 0.24, 0.05, 0.03, chrome, { p: [0, 0.755, 3.855] }).box(0.94, 0.19, 0.05, dark, { p: [0, 0.755, 3.864] }); for (let i = 0; i < 4; i++) body.box(0.93, 0.016, 0.05, 0x8d8b84, { p: [0, 0.695 + i * 0.041, 3.875] }); body.rbox(0.13, 0.07, 0.03, 0.012, chrome, { p: [0, 0.755, 3.895] });
  body.rbox(1.86, 0.2, 0.24, 0.07, 0x4b4944, { p: [0, 0.52, 3.86] }).rbox(0.9, 0.07, 0.03, 0.01, dark, { p: [0, 0.5, 3.975] }).rbox(1.76, 0.15, 0.14, 0.04, chrome, { p: [0, 0.5, -1.25] }).box(1.3, 0.012, 0.13, dark, { p: [0, 0.578, -1.25] }); plate(body, 0.6, 3.985); plate(body, 0.68, -1.21);
  for (const s of [1, -1]) {
    light(body, s * 0.65, 0.775, 3.852, 0.25, 0.18, 0xf8f0d8, 0.18); light(body, s * 0.85, 0.775, 3.78, 0.08, 0.16, 0xd9822c, 0.85); body.cyl(0.045, 0.045, 0.03, 0xf0e7cc, { p: [s * 0.62, 0.52, 3.98], r: [Math.PI / 2, 0, 0] }, 10);
    light(body, s * 0.85, 0.85, -1.195, 0.09, 0.3, 0xa8241c); body.box(0.09, 0.07, 0.03, 0xd9822c, { p: [s * 0.85, 0.94, -1.212] }).box(0.09, 0.05, 0.03, 0xe6e2d6, { p: [s * 0.85, 0.76, -1.212] });
    body.rbox(0.03, 0.035, 0.16, 0.012, dark, { p: [s * (W + 0.004), 0.97, 1.18] }).box(0.018, 0.05, 1.3, 0x3a3834, { p: [s * (W + 0.002), 0.62, 1.62] }).rbox(0.12, 0.045, 1.35, 0.015, dark, { p: [s * 0.95, 0.4, 1.55] });
    top.rbox(0.13, 0.19, 0.09, 0.035, dark, { p: [s * 1.06, 1.235, 2.14] }).box(0.13, 0.025, 0.03, dark, { p: [s * 0.94, 1.17, 2.14] });
    top.box(0.5, 0.012, 0.016, dark, { p: [s * 0.28 - 0.05, 1.165, 2.56], r: [0, 0.12, 0.02] });
    body.box(0.012, 0.012, 1.05, 0x5b5953, { p: [s * 0.5, 1.1, 3.02], r: [0.085, 0, 0] }).box(0.05, 0.22, 0.02, dark, { p: [s * 0.86, 0.32, -0.52] });
  }
  for (const z of [1.02, 2.3, 0.935]) gap(body, h.at, z, 0.08); gap(body, h.at, 2.62, 0.55); body.box(1.5, 0.008, 0.012, 0x4a4741, { p: [0, 1.135, 2.62] });
  // المقصورة: شباك خلفي وإطاراته
  glassKit.box(1.2, 0.4, 0.012, 0xffffff, { p: [0, 1.4, 0.945] }); top.rbox(1.3, 0.05, 0.03, 0.01, dark, { p: [0, 1.62, 0.945] }).box(0.04, 0.42, 0.02, dark, { p: [0, 1.4, 0.94] });
  for (const s of [1, -1]) top.box(0.012, 0.55, 0.03, dark, { p: [s * 0.79, 1.38, 1.5], r: [0, 0, s * 0.27] });
  // رف سقف وحبال: لمسة الشغل الميداني
  for (const z of [1.15, 1.75]) top.cyl(0.02, 0.02, 1.36, dark, { p: [0, 1.82, z], r: [0, 0, Math.PI / 2] }, 6);
  for (const s of [1, -1]) top.cyl(0.02, 0.02, 0.75, dark, { p: [s * 0.62, 1.82, 1.45], r: [Math.PI / 2, 0, 0] }, 6);
  top.add(turned([[0, 0], [0.13, 0.01], [0.13, 0.12], [0.1, 0.16], [0, 0.17]], 1, 12), 0xd6852b, { p: [0, 1.76, 1.45] });
  // الداخل المرئي من الزجاج
  cabin.box(1.66, 0.5, 1.6, 0x2a2623, { p: [0, 0.8, 1.77] }).rbox(1.6, 0.16, 0.34, 0.05, 0x38332f, { p: [0, 1.06, 2.32] }).add(new THREE.TorusGeometry(0.18, 0.015, 6, 20), 0x1f1c1a, { p: [0.36, 1.12, 2.0], r: [-0.45, 0, 0] });
  cabin.rbox(1.45, 0.55, 0.16, 0.06, 0x4c4640, { p: [0, 1.22, 1.08], r: [-0.12, 0, 0] }).rbox(1.45, 0.16, 0.55, 0.06, 0x544d46, { p: [0, 1.0, 1.35] });
  return { body: body.build(), top: top.build(), glass: glassKit.build(), cabin: cabin.build() };
}

/** المقصورة من كرسي السائق. */
export function cockpit() {
  const k = new Kit(), dash = 0x3b3733, trim = 0x2a2725;
  k.add(loft([{ z: 2.0, w: 0.82, y0: 0.7, y1: 1.1, r: 0.07 }, { z: 2.16, w: 0.83, y0: 0.7, y1: 1.17, r: 0.07 }, { z: 2.62, w: 0.83, y0: 0.7, y1: 1.12, r: 0.05 }]), dash);
  k.rbox(0.46, 0.17, 0.09, 0.03, trim, { p: [0.36, 1.16, 2.04], r: [0.3, 0, 0] });
  for (const x of [0.25, 0.47]) k.cyl(0.066, 0.066, 0.02, 0xe9e4d2, { p: [x, 1.165, 1.985], r: [-1.27, 0, 0] }, 18).box(0.006, 0.055, 0.004, 0xc8321f, { p: [x, 1.18, 1.968], r: [0.3, 0, 0.7] });
  k.rbox(0.3, 0.12, 0.04, 0.015, trim, { p: [-0.05, 0.98, 1.99] }).box(0.2, 0.035, 0.01, 0x8fd0c0, { p: [-0.05, 1.0, 1.966] });
  for (const x of [-0.55, 0.0, 0.74]) k.rbox(0.15, 0.07, 0.03, 0.012, trim, { p: [x, 1.08, 2.0] });
  k.rbox(0.4, 0.2, 0.02, 0.01, 0x46413b, { p: [-0.5, 0.92, 1.99] });
  k.rbox(1.72, 0.03, 1.2, 0.01, 0x3a3531, { p: [0, 1.135, 1.5] }).rbox(1.56, 0.06, 1.1, 0.02, 0xd8d2c6, { p: [0, 1.685, 1.45] });
  for (const s of [1, -1]) {
    k.rbox(0.07, 0.92, 0.08, 0.02, 0x9b9385, { p: [s * 0.79, 1.4, 2.28], r: [-0.86, 0, s * 0.1] });
    k.rbox(0.08, 0.34, 1.3, 0.03, 0x5a534b, { p: [s * 0.86, 0.96, 1.5] }).rbox(0.09, 0.05, 1.3, 0.02, trim, { p: [s * 0.85, 1.13, 1.5] });
    k.rbox(0.07, 0.6, 0.14, 0.03, 0x9b9385, { p: [s * 0.8, 1.4, 1.0], r: [0, 0, s * 0.22] });
    k.rbox(0.5, 0.15, 0.02, 0.008, 0xa79e8d, { p: [s * 0.38, 1.645, 1.86], r: [-1.42, 0, 0] });
  }
  // مسبحة معلّقة تحت المرآة
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; k.ball(0.009, 0x7d3a22, { p: [Math.sin(a) * 0.03, 1.4 + Math.cos(a) * 0.055, 2.0] }, 6, 5); }
  k.cyl(0.002, 0.002, 0.1, 0x7d3a22, { p: [0, 1.5, 2.0] }, 4).box(0.006, 0.06, 0.006, 0x7d3a22, { p: [0, 1.315, 2.0] });
  const w = new Kit();
  w.add(new THREE.TorusGeometry(0.185, 0.017, 8, 28), 0x24211f).cyl(0.05, 0.055, 0.04, 0x2c2926, { r: [Math.PI / 2, 0, 0] }, 14);
  for (const a of [0, 2.1, -2.1]) w.box(0.035, 0.17, 0.014, 0x34302c, { p: [Math.sin(a) * 0.1, -Math.cos(a) * 0.1, 0], r: [0, 0, a] });
  return { shell: k.build(), wheel: w.build() };
}

/** أرضية التحميل: مشتركة بين كل المقطورات ذات الشبكة. */
export const DECK = { y: 0.78, front: -1.18, cellW: 0.6, cellL: 0.66, cellH: 0.42 } as const;
/** مركز خلية الشبكة في إحداثيات المقطورة. x=0 يمين الشاشة عند النظر من الخلف = يسار المقطورة. */
export const cellPos = (x: number, y: number, z: number): [number, number, number] => [(1 - x) * DECK.cellW, DECK.y + z * DECK.cellH, DECK.front - 0.06 - (y + 0.5) * DECK.cellL];

export function itemGeometry(kind: ItemKind) {
  const k = new Kit(), card = 0xbd9160; if (goods(k, kind)) return k.build();
  if (kind === 'basket') {
    k.box(0.55, 0.38, 0.6, card, { p: [0, 0.2, 0] }).box(0.09, 0.386, 0.606, 0xe3d3b0, { p: [0, 0.2, 0] });
    for (const s of [1, -1]) k.box(0.012, 0.2, 0.34, 0xf3f0e6, { p: [s * 0.276, 0.2, 0] }).box(0.014, 0.05, 0.24, 0x12766f, { p: [s * 0.277, 0.25, 0] }).box(0.014, 0.025, 0.2, 0x8a8577, { p: [s * 0.277, 0.16, 0] });
    k.box(0.3, 0.2, 0.012, 0xf3f0e6, { p: [0, 0.2, -0.303] }).box(0.2, 0.05, 0.014, 0x12766f, { p: [0, 0.25, -0.304] });
  } else if (kind === 'rice' || kind === 'flour') {
    const fl = kind === 'flour';
    const st = (z: number, w: number, h: number): Station => ({ z, w, y0: 0.01, y1: h, r: 0.14 });
    k.add(loft([st(-0.63, 0.1, 0.16), st(-0.58, 0.22, 0.27), st(-0.45, 0.27, 0.35), st(0, 0.28, 0.38), st(0.45, 0.27, 0.35), st(0.58, 0.22, 0.27), st(0.63, 0.1, 0.16)], false, 4), fl ? 0xf7f3e6 : 0xeeeadd);
    for (const z of [-0.36, 0.36]) k.add(loft([st(z - 0.03, 0.279, 0.372), st(z + 0.03, 0.279, 0.372)], false, 4), fl ? 0xb8432f : 0x2c6aa0);
    k.box(0.26, 0.012, 0.42, fl ? 0xb8432f : 0x2f7d4f, { p: [0, 0.383, 0] }).box(0.16, 0.014, 0.26, 0xf4e9c6, { p: [0, 0.385, 0] });
    for (const s of [1, -1]) k.box(0.05, 0.02, 0.05, 0xb8264f, { p: [0, 0.1, s * 0.66] });
  } else if (kind === 'oil') {
    k.box(0.55, 0.2, 0.6, 0xc99e6b, { p: [0, 0.11, 0] }).box(0.556, 0.07, 0.606, 0xb8264f, { p: [0, 0.12, 0] });
    for (let i = 0; i < 6; i++) { const x = (i % 2) * 0.25 - 0.125, z = Math.floor(i / 2) * 0.19 - 0.19; k.cyl(0.075, 0.08, 0.26, 0xdca41f, { p: [x, 0.21, z] }, 10).cyl(0.025, 0.07, 0.06, 0xe4b23a, { p: [x, 0.36, z] }, 10).cyl(0.026, 0.026, 0.04, 0x2f7d4f, { p: [x, 0.4, z] }, 8); }
  } else if (kind === 'pot') {
    // حافظة وجبات معدنية بغطاء ومقابض
    k.cyl(0.27, 0.26, 0.3, 0xb9bcb8, { p: [0, 0.16, 0] }, 18).cyl(0.275, 0.275, 0.03, 0x0f6d67, { p: [0, 0.2, 0] }, 18).cyl(0.2, 0.28, 0.05, 0xd2d4cf, { p: [0, 0.335, 0] }, 18).cyl(0.035, 0.045, 0.04, 0x2a2725, { p: [0, 0.375, 0] }, 8);
    for (const s of [1, -1]) k.box(0.04, 0.05, 0.16, 0x2a2725, { p: [s * 0.27, 0.27, 0] }).box(0.03, 0.12, 0.05, 0x8f928e, { p: [0, 0.28, s * 0.272] });
  } else if (kind === 'bread' || kind === 'veg') {
    // صندوق بلاستيك مفتوح تظهر محتوياته
    const c = kind === 'bread' ? 0x3a6f9c : 0x3f8a57;
    k.box(0.55, 0.03, 0.6, c, { p: [0, 0.02, 0] });
    for (const s of [1, -1]) { for (const y of [0.09, 0.19]) k.box(0.02, 0.07, 0.6, c, { p: [s * 0.265, y, 0] }).box(0.55, 0.07, 0.02, c, { p: [0, y, s * 0.29] }); for (const z of [0.28, -0.28, 0]) k.box(0.03, 0.24, 0.04, c, { p: [s * 0.262, 0.13, z] }); }
    if (kind === 'bread') for (let l = 0; l < 3; l++) for (let i = 0; i < 4; i++) k.cyl(0.115, 0.12, 0.035, [0xe2b878, 0xd6a35f, 0xedcb92][(i + l) % 3]!, { p: [(i % 2 ? 0.125 : -0.125) + l * 0.008, 0.14 + l * 0.05, i > 1 ? 0.14 : -0.14], r: [0.06 * (l - 1), 0, 0.05 * (i % 2 ? 1 : -1)] }, 12);
    else { k.box(0.5, 0.16, 0.54, 0x5c4a33, { p: [0, 0.1, 0] }); for (let i = 0; i < 20; i++) { const x = (i % 4) * 0.125 - 0.19, z = Math.floor(i / 4) * 0.118 - 0.235, t = Math.floor(i / 4); if (t < 2) k.ball(0.066, 0xc93a26, { p: [x, 0.23, z] }, 8, 5).cyl(0.012, 0.012, 0.015, 0x3f7a3a, { p: [x, 0.295, z] }, 5); else if (t === 2) k.ball(0.055, 0x3f1f3f, { p: [x, 0.23, z], s: [1, 0.9, 1.3] }, 8, 5); else k.add(turned([[0, -0.07], [0.034, -0.05], [0.038, 0], [0.034, 0.05], [0, 0.07]], 1, 7), 0x4f8f3e, { p: [x, 0.22, z], r: [1.57, i, 0], s: 1.15 }); } }
  } else if (kind === 'milk') {
    k.box(0.55, 0.24, 0.6, 0xe9e4d6, { p: [0, 0.13, 0] }).box(0.556, 0.09, 0.606, 0x4a90b8, { p: [0, 0.1, 0] });
    for (let i = 0; i < 6; i++) { const x = (i % 2) * 0.25 - 0.125, z = Math.floor(i / 2) * 0.19 - 0.19; k.cyl(0.082, 0.082, 0.13, 0xf4f1e8, { p: [x, 0.3, z] }, 12).cyl(0.084, 0.084, 0.05, 0x4a90b8, { p: [x, 0.3, z] }, 12).cyl(0.084, 0.084, 0.02, 0xc9a23f, { p: [x, 0.373, z] }, 12); }
  } else if (kind === 'gift') {
    k.box(0.54, 0.34, 0.58, 0x176f69, { p: [0, 0.18, 0] }).box(0.56, 0.06, 0.6, 0x0f5a55, { p: [0, 0.34, 0] }).box(0.09, 0.382, 0.606, 0xe0a93a, { p: [0, 0.192, 0] }).box(0.566, 0.382, 0.09, 0xe0a93a, { p: [0, 0.192, 0] });
    for (const s of [1, -1]) k.add(new THREE.TorusGeometry(0.06, 0.02, 5, 10), 0xe0a93a, { p: [s * 0.06, 0.4, 0], r: [0.9, s * 0.6, 0] });
    for (let i = 0; i < 4; i++) k.box(0.05, 0.05, 0.008, 0xf4e3b4, { p: [(i % 2 ? 1 : -1) * 0.16, 0.12 + Math.floor(i / 2) * 0.12, -0.292], r: [0, 0, 0.785] });
  } else if (kind === 'blanket') {
    for (const [i, c] of [0x8b7a58, 0x3f6478, 0x9a4a55].entries()) k.add(loft([{ z: -0.3, w: 0.2, y0: 0.02 + i * 0.115, y1: 0.1 + i * 0.115, r: 0.04 }, { z: -0.26, w: 0.265, y0: 0.005 + i * 0.115, y1: 0.12 + i * 0.115, r: 0.05 }, { z: 0.26, w: 0.265, y0: 0.005 + i * 0.115, y1: 0.12 + i * 0.115, r: 0.05 }, { z: 0.3, w: 0.2, y0: 0.02 + i * 0.115, y1: 0.1 + i * 0.115, r: 0.04 }], false, 3), c);
    for (const z of [-0.14, 0.14]) k.box(0.545, 0.365, 0.025, 0xd9c9a0, { p: [0, 0.182, z] }); k.box(0.16, 0.012, 0.1, 0xf3f0e6, { p: [0, 0.368, 0] });
  } else if (kind === 'school') {
    k.box(0.55, 0.2, 0.6, card, { p: [0, 0.11, 0] }).box(0.556, 0.05, 0.606, 0x12766f, { p: [0, 0.12, 0] });
    for (let i = 0; i < 6; i++) k.box(0.2, 0.05, 0.26, [0x2c6aa0, 0xb8432f, 0xe0a93a, 0x3f8a57][i % 4]!, { p: [i % 2 ? 0.13 : -0.13, 0.22 + Math.floor(i / 2) * 0.052, -0.12], r: [0, (i - 2) * 0.05, 0] });
    for (let i = 0; i < 7; i++) k.cyl(0.012, 0.012, 0.2, [0xe0a93a, 0xb8432f, 0x2c6aa0][i % 3]!, { p: [-0.18 + i * 0.03, 0.29, 0.18], r: [0.14 * (i % 3 - 1), 0, 0.09 * (i - 3)] }, 6);
  } else if (kind === 'rubble') {
    const tones = [0xb7aea0, 0x9c9386, 0xc6bdae, 0x8f867a, 0xa7826a];
    for (let i = 0; i < 15; i++) { const a = i * 2.4, q = Math.sqrt(i / 15) * 0.27, s = 0.13 + ((i * 7) % 5) * 0.035; k.box(s * 1.6, s * 0.9, s * 1.2, tones[i % 5]!, { p: [Math.cos(a) * q, 0.12 + (1 - i / 15) * 0.22, Math.sin(a) * q], r: [i * 1.3, i * 0.9, i * 0.7] }); }
    k.cyl(0.012, 0.012, 0.6, 0x6b4029, { p: [0.08, 0.36, 0], r: [0.5, 0, 1.1] }, 4);
  } else if (kind === 'cement') {
    const st = (z: number, w: number, h: number): Station => ({ z, w, y0: 0.01, y1: h, r: 0.12 });
    k.add(loft([st(-0.62, 0.14, 0.2), st(-0.58, 0.24, 0.3), st(-0.42, 0.275, 0.36), st(0.42, 0.275, 0.36), st(0.58, 0.24, 0.3), st(0.62, 0.14, 0.2)], false, 4), 0xb9ab92);
    for (const z of [-0.3, 0.3]) k.add(loft([st(z - 0.07, 0.279, 0.366), st(z + 0.07, 0.279, 0.366)], false, 4), 0x2f5f8a); k.box(0.3, 0.012, 0.34, 0xe7dfcc, { p: [0, 0.364, 0] }).box(0.2, 0.014, 0.08, 0xb0402a, { p: [0, 0.366, 0] });
  } else if (kind === 'glass') {
    // شباكان داخل قفص خشب: الإزاز مائل ويبان من الجنب
    for (const z of [-0.6, 0.6]) k.box(0.54, 0.05, 0.06, 0xb58a55, { p: [0, 0.03, z] }).box(0.05, 0.38, 0.05, 0xb58a55, { p: [0.24, 0.2, z] }).box(0.05, 0.38, 0.05, 0xb58a55, { p: [-0.24, 0.2, z] }).box(0.54, 0.04, 0.05, 0xb58a55, { p: [0, 0.38, z] });
    for (const x of [-0.13, 0, 0.13]) k.box(0.03, 0.34, 1.16, 0x9fc4cc, { p: [x, 0.21, 0], r: [0, 0, 0.05] }).box(0.045, 0.035, 1.2, 0xe9e6dc, { p: [x - 0.009, 0.385, 0] }).box(0.045, 0.035, 1.2, 0xe9e6dc, { p: [x + 0.009, 0.05, 0] }).box(0.045, 0.34, 0.035, 0xe9e6dc, { p: [x, 0.21, 0] });
    k.box(0.5, 0.014, 0.16, 0xc23a28, { p: [0, 0.405, 0.6] });
  } else if (kind === 'oven') {
    k.rbox(0.56, 0.36, 1.26, 0.03, 0xbfc2be, { p: [0, 0.22, 0] }).box(0.5, 0.02, 1.16, 0xd6d8d3, { p: [0, 0.405, 0] });
    for (const s of [1, -1]) k.box(0.02, 0.2, 0.84, 0x23272a, { p: [s * 0.281, 0.22, 0.12] }).box(0.03, 0.03, 0.7, 0xe3e4df, { p: [s * 0.3, 0.345, 0.12] }).box(0.022, 0.2, 0.2, 0x7e837f, { p: [s * 0.281, 0.22, -0.48] }).box(0.03, 0.03, 0.03, 0xc23a28, { p: [s * 0.29, 0.27, -0.48] }).box(0.03, 0.03, 0.03, 0x2c7a47, { p: [s * 0.29, 0.19, -0.48] });
    for (const z of [-0.5, 0.5]) k.box(0.5, 0.05, 0.08, 0xa97f4c, { p: [0, 0.025, z] });
  } else if (kind === 'swing') {
    for (let i = 0; i < 9; i++) k.cyl(0.035, 0.035, 1.9, [0xc23a28, 0x2f6fa3, 0xe0b04a][i % 3]!, { p: [(i % 3) * 0.1 - 0.1, 0.06 + Math.floor(i / 3) * 0.085, 0], r: [1.5708, 0, 0] }, 7);
    for (const z of [-0.6, 0.6]) k.box(0.36, 0.3, 0.05, 0x3a3733, { p: [0, 0.15, z] }); for (const x of [-0.17, 0.17]) k.box(0.18, 0.04, 0.4, 0x2f7d4f, { p: [x, 0.32, 0.1] });
  } else if (kind === 'slide') {
    k.box(0.44, 0.04, 1.9, 0xe3b02f, { p: [0, 0.1, 0] }); for (const s of [1, -1]) k.rbox(0.06, 0.2, 1.92, 0.02, 0xc23a28, { p: [s * 0.24, 0.16, 0] }); for (let i = 0; i < 4; i++) k.cyl(0.018, 0.018, 0.44, 0x6c7272, { p: [0, 0.05, i * 0.5 - 0.75], r: [0, 0, 1.5708] }, 6);
  } else if (kind === 'turf') {
    k.cyl(0.2, 0.2, 1.22, 0x4c8a3a, { p: [0, 0.2, 0], r: [1.5708, 0, 0] }, 16).cyl(0.17, 0.17, 1.226, 0x3a3027, { p: [0, 0.2, 0], r: [1.5708, 0, 0] }, 16).cyl(0.12, 0.12, 1.23, 0x4c8a3a, { p: [0, 0.2, 0], r: [1.5708, 0, 0] }, 14).cyl(0.06, 0.06, 1.234, 0x3a3027, { p: [0, 0.2, 0], r: [1.5708, 0, 0] }, 10);
    for (const z of [-0.35, 0.35]) k.cyl(0.204, 0.204, 0.03, 0xe9e2d2, { p: [0, 0.2, z], r: [1.5708, 0, 0] }, 16);
  } else if (kind === 'sapling') {
    k.add(turned([[0, 0], [0.13, 0], [0.18, 0.24], [0.16, 0.24], [0, 0.22]], 1, 12), 0xa6532f).cyl(0.016, 0.022, 0.5, 0x7c674e, { p: [0, 0.45, 0] }, 6);
    for (let i = 0; i < 22; i++) { const a = i * 2.4, y = 0.48 + (i / 22) * 0.42, q = 0.2 * Math.sin(Math.PI * (0.25 + (i / 22) * 0.7)); k.ball(0.055, [0x7f9a62, 0x6b8852, 0x93ab74][i % 3]!, { p: [Math.cos(a) * q, y, Math.sin(a) * q], s: [1.3, 0.5, 0.6], r: [0, -a, 0.5] }, 6, 4); }
  } else if (kind === 'balls') {
    for (const [x, y, z, c] of [[-0.12, 0.13, -0.14, 0xf2efe6], [0.13, 0.13, -0.1, 0xc23a28], [0, 0.13, 0.15, 0x2f6fa3], [0.02, 0.33, -0.02, 0xe0b04a]] as const) k.ball(0.13, c, { p: [x, y, z] }, 12, 9).add(new THREE.TorusGeometry(0.131, 0.008, 4, 16), 0x2a2725, { p: [x, y, z], r: [x * 3, z * 4, 0] });
  } else if (kind === 'water') {
    k.box(0.01, 0.01, 0.01, 0x3b7ea6);
  } else {
    k.box(0.55, 0.07, 0.6, card, { p: [0, 0.045, 0] });
    for (let l = 0; l < 2; l++) for (let i = 0; i < 9; i++) { const p: [number, number, number] = [(i % 3) * 0.175 - 0.175, 0.11 + l * 0.17, Math.floor(i / 3) * 0.19 - 0.19]; k.cyl(0.08, 0.08, 0.15, [0xb23a2c, 0xc9bfa6, 0x3d7a54][(i + l) % 3]!, { p }, 10).cyl(0.082, 0.082, 0.02, 0xd4d2ca, { p: [p[0], p[1] + 0.075, p[2]] }, 10); }
  }
  return k.build();
}
