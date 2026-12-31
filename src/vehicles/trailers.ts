import * as THREE from 'three';
import { Kit, loft, turned } from '../world/build';
import type { TrailerId } from '../data/vehicles';
import { dark, DECK } from './models';

const L = 5 * DECK.cellL + 0.12, z0 = DECK.front, mid = z0 - L / 2, W = 0.96, frame = 0x1f6b62, wood = [0xa9845a, 0x9a7850, 0xb28e63, 0x8f6f49], steel = 0x8d979a;
export interface TrailerShape { body: THREE.BufferGeometry; /** غطاء يُرفع وقت التحميل حتى تظهر الشبكة */ cover: THREE.BufferGeometry | null; /** لوحة الاسم الجانبية: x, y, عرض */ side: [number, number, number] | null; tail: [number, number, number] }

/** الأصل عند المفصل، والجسم نحو ‎-z. الهيكل والدرجة الخلفية مشتركان. */
function chassis() {
  const k = new Kit();
  for (const s of [1, -1]) {
    k.box(0.09, 0.13, L + 0.05, frame, { p: [s * (W - 0.02), DECK.y - 0.12, mid] });
    k.box(0.05, 0.05, 1.35, frame, { p: [s * 0.36, 0.6, -0.66], r: [0, s * 0.52, 0] });
    k.box(0.3, 0.035, 0.95, 0x2a2725, { p: [s * 0.98, 0.79, -2.95] }).box(0.3, 0.14, 0.035, 0x2a2725, { p: [s * 0.98, 0.73, -2.48], r: [0.5, 0, 0] }).box(0.3, 0.14, 0.035, 0x2a2725, { p: [s * 0.98, 0.73, -3.42], r: [-0.5, 0, 0] });
    k.box(0.14, 0.1, 0.03, 0xb3231c, { p: [s * 0.8, 0.64, z0 - L - 0.05] });
    for (let i = 0; i < 6; i++) k.box(0.012, 0.05, 0.13, i % 2 ? 0xd8d2c2 : 0xb3231c, { p: [s * (W + 0.03), DECK.y - 0.12, z0 - 0.3 - i * 0.56] });
  }
  k.box(0.1, 0.1, 0.5, frame, { p: [0, 0.56, -0.2] }).cyl(0.07, 0.07, 0.12, 0x5f5b54, { p: [0, 0.58, 0] }).cyl(0.045, 0.045, 1.95, dark, { p: [0, 0.37, -2.95], r: [0, 0, Math.PI / 2] }, 8);
  // درجة أبو العبد الخلفية ودرابزينها
  k.box(1.3, 0.05, 0.46, 0x7d7a72, { p: [0, 0.52, z0 - L - 0.27] });
  for (const x of [-0.6, 0.6]) k.box(0.05, 0.3, 0.05, frame, { p: [x, 0.65, z0 - L - 0.06] });
  for (const x of [-0.62, 0.62]) k.cyl(0.022, 0.022, 1.1, frame, { p: [x, DECK.y + 0.5, z0 - L - 0.03] }, 8);
  k.cyl(0.022, 0.022, 1.26, frame, { p: [0, DECK.y + 1.04, z0 - L - 0.03], r: [0, 0, Math.PI / 2] }, 8);
  return k;
}
function deck(k: Kit, rows = 2, metal = false) {
  const c = (i: number) => (metal ? [0x9aa09f, 0x8f9594][i % 2]! : wood[i % 4]!);
  for (let i = 0; i < 9; i++) k.box(0.2, 0.05, L, c(i), { p: [-0.86 + i * 0.215, DECK.y - 0.03, mid] });
  for (let r = 0; r < rows; r++) { const y = DECK.y + 0.12 + r * 0.21, col = metal ? 0xb9c0bd : r ? 0xc7a24a : wood[1]!; for (const s of [1, -1]) k.box(0.035, 0.15, L, col, { p: [s * W, y, mid] }); for (const z of [z0, z0 - L]) k.box(W * 2, 0.15, 0.035, col, { p: [0, y, z] }); }
  for (const s of [1, -1]) for (let i = 0; i <= 3; i++) k.box(0.06, 0.52, 0.06, frame, { p: [s * (W + 0.03), DECK.y + 0.16, z0 - 0.05 - (i * (L - 0.1)) / 3] });
}
/** قماش مشدود على أقواس، يرتخي قليلًا بينها. */
function canvasRoof(k: Kit) {
  const half: [number, number][] = [[1.01, 1.28], [1.02, 1.55], [1.0, 1.86], [0.9, 2.08], [0.66, 2.24], [0.34, 2.32]], sec: [number, number][] = [...half, [0, 2.34], ...[...half].reverse().map(([x, y]): [number, number] => [-x, y])], n = 24, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, sag = Math.abs(Math.sin(t * Math.PI * 3)); for (const [x, y] of sec) pos.push(x * (1 - sag * 0.018), y - (y > 2 ? sag * 0.05 : 0) + (y < 1.3 ? Math.sin(t * 40) * 0.025 : 0), z0 + 0.03 - t * (L + 0.06)); }
  for (let i = 0; i < n; i++) for (let j = 0; j < sec.length - 1; j++) { const a = i * sec.length + j, b = a + 1, c = a + sec.length, d = c + 1; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); k.add(g, 0x2f7f78);
  // الواجهة الأمامية مغلقة، والخلفية مفتوحة بستارة ملفوفة
  const f = new THREE.Shape(sec.map(([x, y]) => new THREE.Vector2(x, y))); k.add(new THREE.ShapeGeometry(f), 0x2a736d, { p: [0, 0, z0 + 0.03] });
  k.cyl(0.055, 0.055, 1.7, 0x25665f, { p: [0, 2.12, z0 - L - 0.05], r: [0, 0, Math.PI / 2] }, 8);
  for (let i = 0; i <= 3; i++) { const z = z0 - (i * L) / 3; for (const s of [1, -1]) k.cyl(0.02, 0.02, 1.1, 0x55605f, { p: [s * 0.985, 1.3, z] }, 6); }
  for (const s of [1, -1]) for (let i = 0; i < 9; i++) k.cyl(0.007, 0.007, 0.42, 0xe6dcc2, { p: [s * 1.025, 1.08, z0 - 0.2 - i * 0.38], r: [i % 2 ? 0.35 : -0.35, 0, 0] }, 4);
}
export function trailerShape(id: TrailerId): TrailerShape {
  const k = chassis(), tail: [number, number, number] = [0.42, DECK.y + 0.23, z0 - L - 0.025];
  if (id === 'open') { deck(k); return { body: k.build(), cover: null, side: null, tail }; }
  if (id === 'tarp') { deck(k); const c = new Kit(); canvasRoof(c); return { body: k.build(), cover: c.build(), side: [1.035, 1.62, 1.7], tail }; }
  if (id === 'cage') {
    deck(k, 1, true); const H = 1.32, c = new Kit();
    for (const s of [1, -1]) { for (let i = 0; i <= 11; i++) k.cyl(0.016, 0.016, H, steel, { p: [s * W, DECK.y + H / 2, z0 - (i * L) / 11] }, 5); for (const y of [0.45, 0.88, H]) k.box(0.035, 0.035, L, y === H ? frame : steel, { p: [s * W, DECK.y + y, mid] }); }
    for (const z of [z0, z0 - L]) { for (let i = 0; i <= 7; i++) k.cyl(0.016, 0.016, H, steel, { p: [-W + (i * 2 * W) / 7, DECK.y + H / 2, z] }, 5); k.box(2 * W, 0.035, 0.035, frame, { p: [0, DECK.y + H, z] }); }
    for (let i = 1; i < 11; i++) c.box(2 * W, 0.022, 0.022, steel, { p: [0, DECK.y + H, z0 - (i * L) / 11] }); c.box(0.03, 0.03, L, frame, { p: [0, DECK.y + H, mid] });
    return { body: k.build(), cover: c.build(), side: [W + 0.03, DECK.y + 0.66, 1.3], tail };
  }
  if (id === 'insulated') {
    deck(k, 1, true); const c = new Kit(), y = 1.52;
    c.rbox(2.0, 1.44, L + 0.08, 0.07, 0xe9ebe4, { p: [0, y, mid] }).box(2.02, 0.09, L + 0.09, frame, { p: [0, y - 0.6, mid] });
    for (const s of [1, -1]) for (let i = 1; i < 5; i++) c.box(0.012, 1.24, 0.018, 0xb9beb6, { p: [s * 1.001, y + 0.04, z0 - (i * L) / 5] });
    for (const s of [1, -1]) { c.box(0.86, 1.14, 0.03, 0xdfe2da, { p: [s * 0.45, y + 0.04, z0 - L - 0.05] }).cyl(0.018, 0.018, 1.1, 0x6f7674, { p: [s * 0.09, y + 0.04, z0 - L - 0.08] }, 6).box(0.05, 0.05, 0.05, 0x2a2725, { p: [s * 0.09, y - 0.1, z0 - L - 0.1] }); for (const q of [0.4, -0.35]) c.box(0.06, 0.1, 0.04, 0x6f7674, { p: [s * 0.9, y + q, z0 - L - 0.06] }); }
    c.cyl(0.13, 0.16, 0.08, 0xc9cec6, { p: [0, y + 0.75, mid] }, 12);
    return { body: k.build(), cover: c.build(), side: [1.012, y + 0.08, 1.75], tail: [0, 0.72, z0 - L - 0.09] };
  }
  // خزان الميّ: أسطوانة محدّبة الطرفين على مساند، بفتحة وسلّم وحنفيات
  const y = 1.47, R = 0.7;
  for (let i = 0; i < 4; i++) k.box(1.9, 0.05, 0.4, 0x6f7a7b, { p: [0, DECK.y - 0.03, z0 - 0.35 - i * 0.9] });
  k.add(turned([[0, -1.62], [0.3, -1.6], [0.56, -1.5], [R, -1.32], [R, 1.32], [0.56, 1.5], [0.3, 1.6], [0, 1.62]], 1, 26), 0x4d8fb3, { p: [0, y, mid], r: [Math.PI / 2, 0, 0] });
  for (const z of [-1.0, 0, 1.0]) k.add(turned([[R + 0.012, -0.04], [R + 0.022, 0], [R + 0.012, 0.04]], 1, 26), 0x37708e, { p: [0, y, mid + z], r: [Math.PI / 2, 0, 0] });
  for (const z of [-1.1, 1.1]) k.add(loft([{ z: -0.09, w: 0.62, y0: 0, y1: 0.34, r: 0.04 }, { z: 0.09, w: 0.62, y0: 0, y1: 0.34, r: 0.04 }]), 0x37474a, { p: [0, DECK.y, mid + z] });
  k.cyl(0.2, 0.22, 0.12, 0x37708e, { p: [0, y + R + 0.03, mid] }, 14).cyl(0.23, 0.23, 0.03, 0xc9cec6, { p: [0, y + R + 0.1, mid] }, 14);
  for (const x of [-0.45, 0.45]) k.cyl(0.03, 0.03, 0.2, 0xb48a3a, { p: [x, 0.98, z0 - L + 0.05], r: [Math.PI / 2, 0, 0] }, 8).box(0.1, 0.025, 0.025, 0xb8264f, { p: [x, 1.03, z0 - L] });
  for (const x of [0.62, 0.86]) k.cyl(0.014, 0.014, 1.1, 0xc9cec6, { p: [x, 1.42, z0 - 0.12] }, 6); for (let i = 0; i < 4; i++) k.cyl(0.012, 0.012, 0.24, 0xc9cec6, { p: [0.74, 1.05 + i * 0.24, z0 - 0.12], r: [0, 0, Math.PI / 2] }, 6);
  return { body: k.build(), cover: null, side: [R + 0.03, y + 0.02, 1.5], tail: [0, 0.72, z0 - L - 0.09] };
}
