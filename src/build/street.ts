import * as THREE from 'three';
import { clamp, rng } from '../core/math';
import { glow, label } from '../world/textures';
import { Kit, purge, turned, type Vec3 } from '../world/build';
import { trafficModel } from '../vehicles/street';
import type { Look, Person } from '../world/people';
import { leafTexture, rubble, treeLeaves } from '../world/props';
import { breeze, translucent } from '../core/post';
import { weather } from '../world/surface';
import type { World } from '../world/world';
import { itemGeometry } from '../vehicles/models';
import { makeHouse } from './house';
import { STREETS } from './lines';
import { makePlot, type Plot } from './plots';
import { AWNINGS, here, SCOOPS, type Hara, type JobId } from './rules';
import { canvasTex, FONT, Site, type Tools } from './site';
import { HOUSE_SIGN } from './text';
import type { LineId } from '../data/lines';

/** جدارية: شمس وبيوت وزيتونة وطيارات ورق، مرسومة بالكود. */
const MURAL: Record<LineId, [string, string, string]> = { rimal: ['#8fc7d6', '#3f8a57', 'kite'], shati: ['#f0b98a', '#2f7f9c', 'fish'], nasr: ['#b9d3a8', '#a8703f', 'bird'], shujaiya: ['#9fd0e6', '#4f9a4a', 'kite'], jabalia: ['#cfe6ea', '#2f6fa3', 'drop'], nuseirat: ['#f3c27a', '#a8432f', 'bird'], zawaida: ['#a9d8c4', '#5f8a3a', 'drop'], deir: ['#f2a98a', '#2b6f9e', 'fish'], khan: ['#e9cf8e', '#8a5a30', 'bird'], mawasi: ['#7fb4d8', '#d9b46a', 'kite'] };
function mural(line: LineId) {
  const [sky, land, motif] = MURAL[line];
  return canvasTex(1024, 256, (g) => {
    g.fillStyle = sky; g.fillRect(0, 0, 1024, 256); g.fillStyle = '#f2b53c'; g.beginPath(); g.arc(160, 120, 62, 0, 7); g.fill(); g.strokeStyle = '#f2b53c'; g.lineWidth = 12; for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.beginPath(); g.moveTo(160 + Math.cos(a) * 76, 120 + Math.sin(a) * 76); g.lineTo(160 + Math.cos(a) * 100, 120 + Math.sin(a) * 100); g.stroke(); }
    g.fillStyle = land; g.beginPath(); g.moveTo(0, 256); g.quadraticCurveTo(260, 160, 520, 220); g.quadraticCurveTo(800, 150, 1024, 210); g.lineTo(1024, 256); g.fill();
    for (const [x, w, h, c] of [[330, 70, 90, '#e9dcc3'], [405, 56, 120, '#d98a63'], [466, 74, 76, '#f3ead6']] as const) { g.fillStyle = c; g.fillRect(x, 222 - h, w, h); g.fillStyle = '#1f4e9c'; for (let i = 0; i < 2; i++) g.fillRect(x + 12 + i * (w / 2 - 4), 236 - h, 14, 20); }
    g.fillStyle = '#7a5836'; g.fillRect(630, 120, 20, 100); g.fillStyle = '#2f6b41'; for (const [x, y, r] of [[640, 96, 46], [602, 112, 34], [680, 114, 34]] as const) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    if (motif === 'kite') for (const [x, y, c] of [[790, 70, '#c4472a'], [890, 112, '#1f4e9c'], [960, 56, '#e0a52c']] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - 34); g.lineTo(x + 26, y); g.lineTo(x, y + 34); g.lineTo(x - 26, y); g.fill(); g.strokeStyle = '#33424f'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y + 34); g.quadraticCurveTo(x - 20, y + 70, x + 6, y + 100); g.stroke(); }
    else for (const [x, y, c] of [[780, 84, '#c4472a'], [880, 130, '#1f4e9c'], [960, 70, '#f3ead6']] as const) { g.fillStyle = c; g.beginPath(); if (motif === 'fish') { g.ellipse(x, y, 40, 19, 0, 0, 7); g.moveTo(x + 32, y); g.lineTo(x + 62, y - 22); g.lineTo(x + 62, y + 22); } else if (motif === 'drop') { g.moveTo(x, y - 44); g.quadraticCurveTo(x + 40, y + 6, x, y + 28); g.quadraticCurveTo(x - 40, y + 6, x, y - 44); } else { g.ellipse(x, y, 30, 14, -0.3, 0, 7); g.moveTo(x - 6, y); g.quadraticCurveTo(x + 4, y - 46, x + 40, y - 50); g.lineTo(x + 18, y); g.moveTo(x - 26, y - 8); g.lineTo(x - 48, y - 4); g.lineTo(x - 26, y + 6); } g.fill(); g.fillStyle = '#1b2733'; g.beginPath(); if (motif !== 'drop') g.arc(x - (motif === 'fish' ? 22 : 20), y - 5, 4, 0, 7); g.fill(); }
    const r = rng(5); g.fillStyle = 'rgba(120,96,64,.13)'; for (let i = 0; i < 150; i++) g.fillRect(r() * 1024, r() * 256, 4 + r() * 40, 2 + r() * 8);
  });
}
/** جذع الزيتونة؛ الورق خامة ثانية. الذبلانة مايلة وأوراقها ناشفة قليلة. */
function trunk(k: Kit, x: number, z: number, s: number, ok: boolean) {
  k.cyl(0.07 * s, 0.13 * s, 2 * s, 0x7c674e, { p: [x, s, z], r: [0.04, 0, ok ? 0.05 : 0.2] }, 8); for (const [a, b] of [[0.5, 0.3], [2.6, -0.35], [4.4, 0.2]] as const) k.cyl(0.03 * s, 0.05 * s, 1.1 * s, 0x7c674e, { p: [x + Math.cos(a) * 0.28 * s - (ok ? 0 : 0.35 * s), 2.3 * s, z + Math.sin(a) * 0.28 * s], r: [b, 0, -Math.cos(a) * 0.55] }, 6);
}

/** الحارة: قطعتا أرض وساحة الفرز، تُبنى مرة وتتغيّر حسب الحفظ. */
export class Street {
  group = new THREE.Group(); /** محاور القطعة: ‎+z نحو الشارع */ lots: THREE.Group[] = [];
  private heaps: THREE.Object3D[] = []; private wreck = new THREE.Group(); private house!: Site; private plot!: Plot; private tools: Tools; private flyer: THREE.Object3D | null = null; private glow: THREE.PointLight | null = null; /** المشوار الغريب: عرض التسليم */ private gift = new THREE.Group(); private extra = new THREE.Group();
  private leaf: THREE.MeshStandardMaterial; private dry: THREE.MeshStandardMaterial; private crown = treeLeaves(); private matte: THREE.MeshStandardMaterial; private plaster: THREE.MeshStandardMaterial; private folk: Person[] = []; private swings: { o: THREE.Object3D; k: number; rider?: Person }[] = []; private runners: { p: Person; a: number; r: number }[] = [];
  private smoke: THREE.Points | null = null; private crane = new THREE.Group(); private boom!: THREE.Mesh; private stick!: THREE.Mesh; bucket!: THREE.Group; private t = 0;
  constructor(private world: World, readonly line: LineId, private night: boolean, shadows: boolean) {
    this.matte = weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), { size: 2.2, amount: 0.5, bump: 0.01, dust: 0.22 });
    this.plaster = weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), { photo: 'plaster', size: 2.6, amount: 0.7, bump: 0.02, dust: 0.3 });
    const leafMap = leafTexture(), lm = (color: number) => breeze(translucent(new THREE.MeshStandardMaterial({ map: leafMap, color, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }), 0.4, 'vec3(1.1, 1.15, .55)'), 0.03, 1.8); this.leaf = lm(0xe6ecd8); this.dry = lm(0xc49a5a);
    for (const s of world.sites) { const g = new THREE.Group(), p = world.pose(s.s - 6); g.position.set(s.center[0], 0, s.center[1]); g.rotation.y = Math.atan2(-p.rx, -p.rz); g.updateMatrixWorld(true); this.lots.push(g); this.group.add(g); }
    this.makeWreck(); this.makeYard(); this.makeCrane(); this.lots[0]!.add(this.wreck, this.extra, this.gift);
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = shadows; o.receiveShadow = true; } }); this.shadows = shadows;
    this.tools = { night, shadows, plaster: this.plaster, mesh: (k, m) => this.mesh(k, m), tree: (x, z, s, ok) => { const k = new Kit(), g = new THREE.Group(); trunk(k, 0, 0, s, ok); k.cyl(0.5, 0.55, 0.2, 0x8a6a48, { p: [0, 0.12, 0] }, 12); g.position.set(x, 0.05, z); g.add(this.mesh(k), this.leaves(0, 0, s, ok)); g.userData.fixed = true; return g; } };
  }
  private shadows: boolean;
  private mesh(k: Kit, m: THREE.Material = this.matte) { const q = new THREE.Mesh(k.build(), m); q.castShadow = this.shadows; q.receiveShadow = true; return q; }
  private leaves(x: number, z: number, s: number, ok = true) { const m = new THREE.Mesh(this.crown, ok ? this.leaf : this.dry); m.position.set(x - (ok ? 0 : 0.4), ok ? -0.55 * s : 0.5, z); m.scale.setScalar(ok ? s : s * 0.55); m.rotation.y = x * 2.3; m.castShadow = this.shadows; m.receiveShadow = true; return m; }
  /** نقطة من قطعة أرض إلى العالم. */
  at(i: number, x: number, y: number, z: number) { return this.lots[i]!.localToWorld(new THREE.Vector3(x, y, z)); }

  // ---- البداية: كوم ركام على القطعتين، وحيطان باقية
  private makeWreck() {
    const geo = rubble(), mat = weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }), { photo: 'debris', size: 2.4, amount: 0.95, bump: 0.05, dust: 0.35 }), r = rng(21), A = this.lots[0]!, B = this.lots[1]!;
    for (let i = 0; i < SCOOPS; i++) {
      const g = new THREE.Group(), lot = i % 2 ? B : A, c: [number, number] = [[-5, -4], [4.5, -5], [-1, 1], [6, 2.5], [-7, 3]][Math.floor(i / 2)] as [number, number];
      for (let j = 0; j < 3; j++) { const m = new THREE.Mesh(geo, mat); m.position.set(c[0] + (r() - 0.5) * 3.4, -0.05, c[1] + (r() - 0.5) * 3); m.rotation.y = r() * 6; m.scale.set(0.85 + r() * 0.4, 1.2 + r() * 0.9, 0.85 + r() * 0.4); g.add(m); } lot.add(g); this.heaps.push(g);
    }
    for (const [lot, dx] of [[A, 0], [B, 0]] as const) {
      const k = new Kit(), cols: [number, number, number][] = [[-7.5 + dx, -7, 3.4], [-3.5, -7.4, 2.2], [0.5, -7.2, 3], [5, -7.5, 1.5], [7.6, -4, 2.6]];
      for (const [x, z, h] of cols) { k.box(0.4, h, 0.4, 0xa9a092, { p: [x, h / 2, z], r: [0, 0, (x % 2) * 0.03] }); for (const o of [-0.1, 0.1]) k.cyl(0.014, 0.014, 1, 0x6b4029, { p: [x + o, h + 0.4, z + o], r: [o * 3, 0, o * 4] }, 4); }
      for (let i = 0; i < 46; i++) { const x = -7.4 + (i % 13) * 0.62, y = 0.11 + Math.floor(i / 13) * 0.22; if (r() < 0.3 + y * 0.28) continue; k.box(0.58, 0.2, 0.2, [0xb5ada0, 0xa79f92, 0xbfb6a7][i % 3]!, { p: [x, y, -7.3] }); }
      k.box(4.4, 0.24, 3, 0xaea597, { p: [3.2, 0.95, -3], r: [0.24, 0.3, 0.42] }); const m = this.mesh(k, this.plaster); m.userData.lot = lot === A ? 0 : 1; if (lot === A) this.wreck.add(m); else { m.applyMatrix4(B.matrixWorld.clone().premultiply(A.matrixWorld.clone().invert())); this.wreck.add(m); }
    }
  }
  /** ساحة الفرز: أكوام مفروزة حسب النوع، ولافتة. */
  private makeYard() {
    const Y = this.lots[2]!, k = new Kit(), r = rng(8), geo = rubble(), mat = (this.heaps[0]!.children[0] as THREE.Mesh).material as THREE.Material;
    for (const [x, z, s] of [[-7, -4, 1.3], [-3, -6, 1], [6.5, -5, 1.2]] as const) { const m = new THREE.Mesh(geo, mat); m.position.set(x, -0.05, z); m.scale.set(s, s * 1.7, s); m.rotation.y = x; Y.add(m); }
    for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) for (let z = 0; z < 2; z++) if (y < 4 || x < 4) k.box(0.4, 0.2, 0.2, [0xb9b1a3, 0xaaa294, 0xc3baab][(x + y + z) % 3]!, { p: [1 + x * 0.43 + (y % 2) * 0.05, 0.12 + y * 0.21, -2 + z * 0.24] });
    for (let i = 0; i < 26; i++) k.cyl(0.016, 0.016, 2.6 + r(), 0x7a4a30, { p: [-1 + r() * 0.7, 0.08 + r() * 0.35, 1 + r() * 0.5], r: [0, r() * 0.3, 1.5708] }, 4);
    for (const x of [-3.6, 3.6]) k.cyl(0.07, 0.07, 3.6, 0x6c7272, { p: [x, 1.8, 6.5] }, 7); Y.add(this.mesh(k));
    const b = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 1.2), new THREE.MeshStandardMaterial({ map: label([{ text: 'ساحة فرز الركام', size: 110 }], 1024, 166, '#1f4e9c', FONT, '#ffc52e'), roughness: 0.8, side: THREE.DoubleSide })); b.position.set(0, 3.1, 6.56); Y.add(b);
  }

  // ---- الجرّافة الصغيرة بجانب المقطورة
  private makeCrane() {
    const k = new Kit(), Y = 0xf0b323, D = 0x2b2e30;
    for (const s of [0.85, -0.85]) { k.rbox(0.42, 0.55, 2.7, 0.16, D, { p: [s, 0.3, 0] }); for (let i = 0; i < 9; i++) k.box(0.46, 0.05, 0.1, 0x45494b, { p: [s, 0.59, i * 0.3 - 1.2] }); }
    k.rbox(1.9, 0.7, 2.1, 0.1, Y, { p: [0, 0.98, -0.25] }).rbox(1.2, 0.5, 0.7, 0.08, D, { p: [0, 1.05, -1.25] }).rbox(0.95, 1.25, 1.1, 0.08, Y, { p: [0.42, 1.85, 0.2] }).box(0.8, 0.7, 0.03, 0x25343b, { p: [0.42, 1.98, 0.76] }).box(0.03, 0.7, 0.8, 0x25343b, { p: [0.9, 1.98, 0.2] }).box(0.03, 0.7, 0.8, 0x25343b, { p: [-0.07, 1.98, 0.2] });
    this.crane.add(this.mesh(k)); const arm = (l: number, w: number) => this.mesh(new Kit().add(new THREE.BoxGeometry(w, w * 1.3, l).translate(0, 0, l / 2), Y).cyl(0.05, 0.05, l * 0.6, 0xcfd3d2, { p: [0, w * 0.95, l * 0.45], r: [1.5708, 0, 0] }, 7).cyl(0.13, 0.13, w * 1.3, D, { r: [0, 0, 1.5708] }, 10));
    this.boom = arm(3.1, 0.26) as THREE.Mesh; this.stick = arm(2.7, 0.2) as THREE.Mesh; this.bucket = new THREE.Group();
    const b = new Kit(); b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.72, 14, 1, true, 0, Math.PI * 1.15), D, { r: [0, 0, 1.5708] }); for (const x of [-0.36, 0.36]) b.cyl(0.42, 0.42, 0.03, D, { p: [x, 0, 0], r: [0, 0, 1.5708] }, 14); for (let i = 0; i < 4; i++) b.box(0.07, 0.05, 0.22, 0xd7d9d6, { p: [i * 0.21 - 0.31, -0.02, 0.48] });
    this.bucket.add(this.mesh(b)); this.crane.add(this.boom, this.stick, this.bucket); this.crane.visible = false; this.group.add(this.crane);
  }
  /** يضع الجرّافة ويمدّ ذراعها إلى نقطة في العالم: مفصلان بقانون جيب التمام. */
  reach(on: boolean, base?: THREE.Vector3, target?: THREE.Vector3, full = true) {
    this.crane.visible = on; if (!on || !base || !target) return;
    this.crane.position.copy(base); this.crane.rotation.y = Math.atan2(target.x - base.x, target.z - base.z); this.crane.updateMatrixWorld(true);
    const t = this.crane.worldToLocal(target.clone()); t.y += 0.45; const o = new THREE.Vector3(-0.35, 1.45, 0.75), dz = t.z - o.z, dy = t.y - o.y, A = 3.1, B = 2.7, d = clamp(Math.hypot(dz, dy), 0.6, A + B - 0.02), base2 = Math.atan2(dy, dz), up = Math.acos(clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1)), a = base2 + up, e = new THREE.Vector3(o.x, o.y + Math.sin(a) * A, o.z + Math.cos(a) * A);
    this.boom.position.copy(o); this.boom.rotation.set(-a, 0, 0); this.stick.position.copy(e); const end = new THREE.Vector3(o.x, o.y + Math.sin(base2) * d, o.z + Math.cos(base2) * d); this.stick.rotation.set(-Math.atan2(end.y - e.y, end.z - e.z), 0, 0); this.bucket.position.set(end.x, end.y - 0.35, end.z); this.bucket.rotation.x = full ? -0.5 : 1.9;
  }

  // ---- لمسات الشارع من الأرباح
  private makeTouches(h: Hara) {
    const S = here(h), has = (t: (typeof S.touches)[number]) => S.touches.includes(t), B = this.lots[1]!, A = this.lots[0]!, toA = (x: number, y: number, z: number) => A.worldToLocal(B.localToWorld(new THREE.Vector3(x, y, z))), far = toA(-9, 0, 0).x, k = new Kit(), g = this.extra, bulbs: Vec3[] = [], pools: Vec3[] = [];
    if (has('lights')) { const wire: number[] = [], n = 6; for (let i = 0; i <= n; i++) { const x = 9 + ((far - 9) * i) / n; k.cyl(0.055, 0.07, 5.4, 0x31556e, { p: [x, 2.7, 10.6] }, 7).cyl(0.055, 0.07, 5.4, 0x31556e, { p: [x, 2.7, 26] }, 7); if (i === n) break; const x2 = 9 + ((far - 9) * (i + 1)) / n; for (const [a, b, m] of [[[x, 10.6], [x2, 26], 26], [[x, 10.6], [x2, 10.6], 11]] as [[number, number], [number, number], number][]) { let p: Vec3 | null = null; for (let j = 0; j <= m; j++) { const q = j / m, c: Vec3 = [a[0] + (b[0] - a[0]) * q, 5.3 - Math.sin(q * Math.PI) * (m > 20 ? 0.9 : 0.5), a[1] + (b[1] - a[1]) * q]; if (p) wire.push(...p, ...c); p = c; if (j % 2) bulbs.push([c[0], c[1] - 0.12, c[2]]); } } } const l = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)), new THREE.LineBasicMaterial({ color: 0x23282b })); g.add(l); }
    if (has('trees')) for (const x of [8.6, -8.8, -13.5, -18.2, -23, far]) { trunk(k, x, 10.1, 1, true); g.add(this.leaves(x, 10.1, 1)); k.add(turned([[0.5, 0], [0.62, 0.5], [0.52, 0.5], [0.5, 0.42], [0, 0.42]], 1, 12), 0xb56a45, { p: [x, 0.05, 10.1] }); }
    if (has('solar')) for (const x of [10.5, -9, -18.5, far + 1]) { k.cyl(0.06, 0.08, 5.6, 0x9aa09c, { p: [x, 2.8, 11.3] }, 8).box(0.06, 0.06, 1.7, 0x9aa09c, { p: [x, 5.4, 12.1] }).box(1, 0.05, 0.7, 0x1c2b46, { p: [x, 5.75, 11.2], r: [0.45, 0, 0] }).box(0.2, 0.08, 0.5, 0xe8ead9, { p: [x, 5.34, 12.8] }); bulbs.push([x, 5.28, 12.8]); pools.push([x, 0.12, 12.8]); }
    if (has('tea')) { for (const [x, z] of [[-4.3, 7.4], [-7, 6.6]] as const) { k.cyl(0.5, 0.5, 0.05, 0xd9d4c6, { p: [x, 0.72, z] }, 16).cyl(0.04, 0.04, 0.7, 0x4a4f50, { p: [x, 0.36, z] }, 6); for (const a of [0.4, 2.5, 4.6]) { const X = x + Math.cos(a) * 0.95, Z = z + Math.sin(a) * 0.95; k.box(0.44, 0.05, 0.44, 0x1f4e9c, { p: [X, 0.46, Z], r: [0, -a, 0] }).box(0.05, 0.5, 0.44, 0x1f4e9c, { p: [X + Math.cos(a) * 0.22, 0.74, Z + Math.sin(a) * 0.22], r: [0, -a, 0] }); for (const q of [-0.17, 0.17]) for (const w of [-0.17, 0.17]) k.box(0.04, 0.46, 0.04, 0x1f4e9c, { p: [X + q, 0.23, Z + w] }); } k.cyl(0.1, 0.13, 0.2, 0x8d9896, { p: [x, 0.85, z] }, 10).cyl(0.035, 0.03, 0.09, 0xb5642c, { p: [x + 0.24, 0.79, z + 0.1] }, 8).cyl(0.035, 0.03, 0.09, 0xb5642c, { p: [x - 0.2, 0.79, z + 0.2] }, 8); } }
    if (S.done.odd) this.keepsake(k);
    if (S.touches.some((t) => t !== 'mural') || (S.done.odd && STREETS[this.line].odd.item !== 'kite')) g.add(this.mesh(k));
    if (h.firm.includes('partner')) { const v = trafficModel('van'), m = new THREE.Mesh(v.body, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x4f7fd0, roughness: 0.5 })), w = new THREE.Mesh(v.glass, new THREE.MeshStandardMaterial({ color: 0x27343a, roughness: 0.15, metalness: 0.3 })); for (const q of [m, w]) { q.position.set(14.5, 0, 9.4); q.rotation.y = Math.PI / 2; q.castShadow = this.shadows; g.add(q); } }
    if (bulbs.length) { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(this.night ? 0.075 : 0.055, 8, 6), new THREE.MeshBasicMaterial({ color: this.night ? 0xffdf9c : 0xf6ecd2 }), bulbs.length), M = new THREE.Matrix4(); bulbs.forEach((b, i) => m.setMatrixAt(i, M.makeTranslation(...b))); g.add(m); }
    if (this.night) for (const p of [...pools, ...(S.done.house ? [[-0, 0.3, 6.6] as Vec3] : []), ...(has('lights') ? [0, 1, 2, 3].map((i): Vec3 => [2 + ((far - 2) * i) / 3, 0.1, 17]) : [])]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow(), color: 0xffb866, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); q.position.set(...p); g.add(q); }
    if (has('mural') && S.done.plot) { const m = new THREE.Mesh(new THREE.PlaneGeometry(16.6, 2.3), new THREE.MeshStandardMaterial({ map: mural(this.line), roughness: 0.95 })); m.position.copy(toA(0, 1.25, -7.85)); m.rotation.y = B.rotation.y - A.rotation.y; g.add(m); }
  }

  // ---- الناس: يزيدون كلما رجعت الحارة
  private people(h: Hara) {
    const S = here(h), D = S.done, C = this.world.crowd, r = rng(97), put = (i: number, look: Look, x: number, z: number, face: number, pose = 0) => { const v = this.at(i, x, 0, z), p = C.add(r, look, v.x, v.z, this.lots[i]!.rotation.y + face); p.pose = pose as Person['pose']; this.folk.push(p); return p; };
    for (const p of this.folk) C.remove(p); this.folk = []; this.runners = []; for (const s of this.swings) delete s.rider;
    for (const [i, s] of this.world.sites.entries()) { const on = i === 2 || !D.house || !D.plot; for (const [j, p] of [s.crew.samar, s.crew.hamoudeh, s.crew.layan].entries()) { const v = i === 2 ? this.at(2, 3 + j * 1.4, 0, 3.5 + j * 0.7) : this.at(i, 6.4 + j * 1.3, 0, 8.2 - j * 0.5); p.x = v.x; p.z = v.z; p.h = this.lots[i]!.rotation.y + 0.5 - j * 0.6; p.visible = on; p.stride = 0; p.pose = 0; } }
    put(0, 'elder', -6.4, 9.3, 0.4); put(1, 'boy', 5.6, 9, -0.5);
    if (D.rubble) put(0, 'woman', -8, 8.9, 1.2);
    if (D.house) { put(0, 'man', 0.5, 2.7, 0).y = 0.24; for (let i = 0; i < 4; i++) put(0, (['woman', 'boy', 'man', 'elderW'] as Look[])[i]!, 0.9 + i * 0.95, 5.6 + (i % 2) * 0.15, i ? -1.57 : Math.PI); put(0, 'girl', -2.6, 8.4, 0.9, 1); }
    if (D.plot) {
      for (const [i, look] of (['girl', 'boy'] as Look[]).entries()) if (this.swings[i * 2]) this.swings[i * 2]!.rider = put(1, look, 0, 0, 0);
      const run = this.plot.run; if (run) for (let i = 0; i < 3; i++) { const p = put(1, i % 2 ? 'girl' : 'boy', 0, 0, 0); p.stride = 0.9; this.runners.push({ p, a: i * 2.1, r: run[2] + i * 0.35 }); }
      for (const [look, x, z, face, pose] of this.plot.folk) { const p = put(1, look, x, z, face, pose); p.y = z < -2.9 && STREETS[this.line].plot.kind === 'stage' ? 1.04 : 0.12; }
    }
    if (S.touches.includes('tea')) { put(0, 'elder', -5.2, 8.1, -2.2); put(0, 'man', -3.2, 8, 2.4); }
    if (S.party) for (let i = 0; i < 9; i++) put(i % 2, (['man', 'woman', 'elder', 'girl', 'boy', 'elderW'] as Look[])[i % 6]!, -7.5 + i * 1.7, 9.1 + (i % 3) * 0.5, Math.PI + (i - 4) * 0.2, i % 4 === 1 ? 2 : 0);
  }
  /** تذكار المشوار الغريب: يبقى في الشارع بعد تسليمه. الطيارة وحدها تطير. */
  private keepsake(k: Kit) {
    const o = STREETS[this.line].odd, geo = itemGeometry(o.item), x = 9.4, z = 7.2, big = o.item === 'sofa' || o.item === 'aquarium' || o.item === 'clock';
    if (o.item === 'kite') { const m = new THREE.Mesh(geo, this.matte); m.scale.setScalar(2.2); this.flyer = new THREE.Group(); this.flyer.add(m); this.extra.add(this.flyer); return; }
    if (o.item === 'sheep') { k.put(geo, { p: [x, 0.02, z], s: 1.5, r: [0, 0.7, 0] }).put(geo, { p: [x - 1.5, 0.02, z - 1.1], s: 1.35, r: [0, -0.9, 0] }); for (let i = 0; i < 6; i++) k.box(1, 0.07, 0.06, 0xa67c48, { p: [x - 2.4 + i, 0.75, z - 2.2] }).box(0.08, 0.9, 0.08, 0x8f6f49, { p: [x - 2.9 + i, 0.45, z - 2.2] }); return; }
    if (o.item === 'clock') { k.put(geo, { p: [x, 1.2, z - 1], r: [-1.5708, 0, 3.1416], s: 1.25 }); return; }
    if (o.item === 'sofa') { k.box(3.6, 0.04, 2.4, 0x8a5a3c, { p: [x - 0.6, 0.04, z] }).box(3.2, 0.045, 2, 0xc9a46a, { p: [x - 0.6, 0.045, z] }).put(geo, { p: [x - 0.6, 0.05, z - 0.4], r: [0, -1.5708, 0], s: 1.3 }); return; }
    const n = o.item === 'melon' ? 6 : o.item === 'hives' ? 3 : o.item === 'pigeons' ? 2 : 1, w = big ? 2 : Math.max(1.1, n * 0.62); if (o.item !== 'hives') { k.box(w, 0.07, 1, 0xb58a55, { p: [x, 0.8, z] }); for (const q of [-1, 1]) k.box(0.08, 0.8, 0.8, 0x8f6f49, { p: [x + q * (w / 2 - 0.1), 0.4, z] }); }
    for (let i = 0; i < n; i++) k.put(geo, { p: [x + (i - (n - 1) / 2) * (o.item === 'hives' ? 1.1 : 0.6), o.item === 'hives' ? 0.05 : 0.84, z], r: [0, big ? 1.5708 : i * 0.4, 0], s: o.item === 'hives' ? 1.5 : o.item === 'melon' ? 1 : 1.25 });
  }
  /** لحظة التسليم: الحمولة الغريبة تكبر وسط الناس. */
  offer(on: boolean, k = 0) {
    for (const o of [...this.gift.children]) if (!on) this.clear(o); if (!on) return; const o = STREETS[this.line].odd; if (!this.gift.children.length) { const n = o.item === 'sheep' ? 2 : Math.min(3, o.cargo[o.item] ?? 1), q = new Kit(), g = itemGeometry(o.item); for (let i = 0; i < n; i++) q.put(g, { p: [(i - (n - 1) / 2) * 0.8, 0, 0] }); const m = this.mesh(q), g2 = new THREE.Group(); if (o.item === 'clock') { m.rotation.set(-1.5708, 0, 3.1416); m.position.y = 0.6; } g2.add(m); this.gift.add(g2); }
    const s = clamp(k * 5, 0, 1), m = this.gift.children[0]!; m.scale.setScalar(Math.max(0.001, s * 2)); m.position.set(0, 0.9 + Math.sin(this.t * 3) * 0.08, 8.6); m.rotation.y = (k - 0.45) * 2.4;
  }

  /** يعيد بناء ما تغيّر. k لجزء الإعمار الجاري، فيظهر من الصفر. */
  refresh(h: Hara, fresh?: JobId) {
    const st = here(h), D = st.done, L = STREETS[this.line]; for (const s of [this.house, this.plot?.site]) if (s) this.clear(s.root); for (const o of [...this.extra.children]) this.clear(o);
    if (this.night && D.plot) { const l = new THREE.PointLight(0xffd9a0, 110, 24, 1.6), v = this.lots[1]!; l.position.set(0, 5.2, 1.5); v.add(l); this.glow?.removeFromParent(); this.glow = l; }
    this.flyer = null; this.heap(st.left); this.wreck.visible = st.left > 0; this.offer(false);
    const H = makeHouse(this.tools, L.house.style, HOUSE_SIGN[this.line], AWNINGS[st.awning] ?? AWNINGS[0], st.windows); this.house = H.site; this.smoke = H.smoke; this.plot = makePlot(this.tools, L.plot.kind, st.trees); this.swings = this.plot.swings; this.lots[0]!.add(this.house.root); this.lots[1]!.add(this.plot.site.root);
    this.house.root.visible = D.house; this.plot.site.root.visible = D.plot; this.house.show(fresh === 'house' ? 0 : 1); this.plot.site.show(fresh === 'plot' ? 0 : 1);
    this.makeTouches(h); this.people(h); if (fresh === 'house' || fresh === 'plot') this.hide(fresh); this.update(0);
  }
  /** يحرّر ما يُستبدل، ويُبقي الخامتين المشتركتين فلا يُعاد تجهيزهما. */
  private clear(root: THREE.Object3D) { root.traverse((o) => { const m = o as THREE.Mesh; if ([this.matte, this.plaster, this.leaf, this.dry].includes(m.material as THREE.MeshStandardMaterial)) m.material = []; if (m.geometry === this.crown) m.geometry = new THREE.BufferGeometry(); }); purge(root); }
  /** أثناء البناء لا أحد داخل القطعة حتى تكتمل. */
  private held: Person[] = [];
  private hide(j: 'house' | 'plot') { const i = j === 'house' ? 0 : 1, c = this.world.sites[i]!.center; this.held = this.folk.filter((p) => Math.hypot(p.x - c[0], p.z - c[1]) < 9.5 || this.runners.some((q) => q.p === p && i === 1) || this.swings.some((q) => q.rider === p && i === 1)); for (const p of this.held) p.visible = false; for (const p of Object.values(this.world.sites[i]!.crew)) p.visible = true; }
  heap(left: number) { this.heaps.forEach((g, i) => (g.visible = i < left)); }
  /** تقدّم الإعمار من 0 إلى 1. */
  grow(j: 'house' | 'plot', k: number) { (j === 'house' ? this.house : this.plot.site).show(k); if (this.smoke && j === 'house') this.smoke.visible = k > 0.98; if (k >= 1 && this.held.length) { for (const p of this.held) p.visible = true; this.held = []; } }
  update(dt: number) {
    this.t += dt; if (this.smoke) (this.smoke.material as THREE.ShaderMaterial).uniforms.t!.value += dt;
    const B = this.lots[1]!, h = B.rotation.y, run = this.plot?.run, ball = this.plot?.ball;
    for (const s of this.swings) { const a = s.rider ? Math.sin(this.t * 2.1 + s.k) * 0.52 : Math.sin(this.t * 1.3 + s.k) * 0.05; s.o.rotation.x = a; if (s.rider) { const q = this.plot.site.root.localToWorld(new THREE.Vector3(s.o.position.x, 2.82 - Math.cos(a) * 2.02, s.o.position.z - Math.sin(a) * 2.02)); s.rider.x = q.x; s.rider.z = q.z; s.rider.y = q.y - 0.02; s.rider.h = h; s.rider.stride = 0; } }
    if (run) for (const q of this.runners) { q.a += dt * (1.3 / q.r); const v = this.at(1, run[0] + Math.cos(q.a) * q.r, 0, run[1] + Math.sin(q.a) * q.r * 0.75); q.p.x = v.x; q.p.z = v.z; q.p.y = 0.12; q.p.h = h - q.a; }
    if (run && ball && this.runners.length) { const a = this.t * 0.9; ball.position.set(run[0] + Math.cos(a) * 0.43 * run[2], 0.27 + Math.abs(Math.sin(this.t * 3.2)) * 0.25, run[1] + Math.sin(a * 1.3) * 0.33 * run[2]); ball.rotation.x += dt * 5; }
    if (this.flyer) { this.flyer.position.set(-2 + Math.sin(this.t * 0.4) * 2, 13 + Math.sin(this.t * 0.7) * 0.8, -4); this.flyer.rotation.set(-1.1 + Math.sin(this.t * 0.9) * 0.12, Math.sin(this.t * 0.5) * 0.3, Math.sin(this.t * 1.1) * 0.15); }
  }
  /** نقاط نظر ثابتة: الشارع كله، أو قطعة، بحسب اتجاه الشاشة. */
  eye(what: JobId | 'all' | 'kept', port: boolean): [THREE.Vector3, THREE.Vector3] {
    if (what === 'rubble' || what === 'all') return port ? [this.at(0, 15, 8.5, 27), this.at(0, -15, 1.5, 1)] : [this.at(0, 15, 8.2, 22), this.at(0, -11.5, 1.2, 1)];
    if (what === 'kept') return STREETS[this.line].odd.item === 'kite' ? [this.at(0, 6, 3, port ? 27 : 22), this.at(0, -1, port ? 7 : 8, 0)] : port ? [this.at(0, 8.5, 3, 15.5), this.at(0, 7.6, -0.6, 6)] : [this.at(0, 9, 2.7, 15), this.at(0, document.documentElement.dir === 'rtl' ? 12 : 6.8, 1.1, 6)];
    if (what === 'odd') return port ? [this.at(0, 1.5, 3.8, 19), this.at(0, 0.6, 1.6, 6)] : [this.at(0, 6, 3, 15.5), this.at(0, 2.2, 1.4, 6)];
    const i = what === 'house' ? 0 : 1, tall = what === 'house' && STREETS[this.line].house.style.upper === 'tower'; return port ? [this.at(i, 4, 7.6, tall ? 28 : 25), this.at(i, -0.5, tall ? 3.6 : 2.6, 0)] : [this.line === 'nuseirat' && !i ? this.at(i, 9.5, 5.4, 22) : this.at(i, 6.5, 4.8, tall ? 26 : 23), this.at(i, -0.5, i ? 1.8 : tall ? 4.2 : 3, 0)];
  }
  dispose() { const C = this.world.crowd; for (const p of this.folk) C.remove(p); this.group.removeFromParent(); purge(this.group); }
}
