import * as THREE from 'three';
import { clamp, rng } from '../core/math';
import { glow, label } from '../world/textures';
import { Kit, purge, turned, type Vec3 } from '../world/build';
import { smokePlumes } from '../world/life';
import type { Look, Person } from '../world/people';
import { leafTexture, rubble, treeLeaves } from '../world/props';
import { breeze, translucent } from '../core/post';
import { weather } from '../world/surface';
import type { World } from '../world/world';
import { AWNINGS, SCOOPS, type Hara, type JobId } from './rules';

const FONT = 'Rakkas, serif';
/** قطعة من بناء: تطلع من الأرض، أو تنزل من فوق، أو تكبر مكانها. */
interface Part { o: THREE.Object3D; t: number; how: 'rise' | 'drop' | 'pop'; y: number; s: THREE.Vector3 }
class Site {
  parts: Part[] = [];
  constructor(readonly root: THREE.Group) {}
  add(o: THREE.Object3D, t: number, how: Part['how'] = 'rise') { this.root.add(o); this.parts.push({ o, t, how, y: o.position.y, s: o.scale.clone() }); return o; }
  /** 0 أرض فاضية، و1 مكتمل. */
  show(k: number) {
    for (const p of this.parts) {
      const q = clamp((k - p.t * 0.82) / 0.18, 0, 1), e = 1 - (1 - q) ** 3, b = q < 1 ? 1 + Math.sin(q * Math.PI) * 0.12 : 1; p.o.visible = q > 0;
      if (p.how === 'rise') p.o.scale.set(p.s.x, p.s.y * Math.max(0.001, e), p.s.z); else if (p.how === 'pop') p.o.scale.copy(p.s).multiplyScalar(Math.max(0.001, e * b)); else p.o.position.y = p.y + (1 - e) * 5;
    }
  }
}
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
/** جدارية: شمس وبيوت وزيتونة وطيارات ورق، مرسومة بالكود. */
function mural() {
  return canvasTex(1024, 256, (g) => {
    g.fillStyle = '#8fc7d6'; g.fillRect(0, 0, 1024, 256); g.fillStyle = '#f2b53c'; g.beginPath(); g.arc(160, 120, 62, 0, 7); g.fill(); g.strokeStyle = '#f2b53c'; g.lineWidth = 12; for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.beginPath(); g.moveTo(160 + Math.cos(a) * 76, 120 + Math.sin(a) * 76); g.lineTo(160 + Math.cos(a) * 100, 120 + Math.sin(a) * 100); g.stroke(); }
    g.fillStyle = '#3f8a57'; g.beginPath(); g.moveTo(0, 256); g.quadraticCurveTo(260, 160, 520, 220); g.quadraticCurveTo(800, 150, 1024, 210); g.lineTo(1024, 256); g.fill();
    for (const [x, w, h, c] of [[330, 70, 90, '#e9dcc3'], [405, 56, 120, '#d98a63'], [466, 74, 76, '#f3ead6']] as const) { g.fillStyle = c; g.fillRect(x, 222 - h, w, h); g.fillStyle = '#1f4e9c'; for (let i = 0; i < 2; i++) g.fillRect(x + 12 + i * (w / 2 - 4), 236 - h, 14, 20); }
    g.fillStyle = '#7a5836'; g.fillRect(630, 120, 20, 100); g.fillStyle = '#2f6b41'; for (const [x, y, r] of [[640, 96, 46], [602, 112, 34], [680, 114, 34]] as const) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    for (const [x, y, c] of [[790, 70, '#c4472a'], [890, 112, '#1f4e9c'], [960, 56, '#e0a52c']] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - 34); g.lineTo(x + 26, y); g.lineTo(x, y + 34); g.lineTo(x - 26, y); g.fill(); g.strokeStyle = '#33424f'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y + 34); g.quadraticCurveTo(x - 20, y + 70, x + 6, y + 100); g.stroke(); }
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
  private heaps: THREE.Object3D[] = []; private wreck = new THREE.Group(); private bakery!: Site; private play!: Site; private extra = new THREE.Group();
  private leaf: THREE.MeshStandardMaterial; private dry: THREE.MeshStandardMaterial; private crown = treeLeaves(); private matte: THREE.MeshStandardMaterial; private plaster: THREE.MeshStandardMaterial; private folk: Person[] = []; private swings: { o: THREE.Object3D; k: number; rider?: Person }[] = []; private ball: THREE.Object3D | null = null; private runners: { p: Person; a: number; r: number }[] = [];
  private smoke: THREE.Points | null = null; private crane = new THREE.Group(); private boom!: THREE.Mesh; private stick!: THREE.Mesh; bucket!: THREE.Group; private t = 0;
  constructor(private world: World, private night: boolean, shadows: boolean) {
    this.matte = weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), { size: 2.2, amount: 0.5, bump: 0.01, dust: 0.22 });
    this.plaster = weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), { photo: 'plaster', size: 2.6, amount: 0.7, bump: 0.02, dust: 0.3 });
    const leafMap = leafTexture(), lm = (color: number) => breeze(translucent(new THREE.MeshStandardMaterial({ map: leafMap, color, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }), 0.4, 'vec3(1.1, 1.15, .55)'), 0.03, 1.8); this.leaf = lm(0xe6ecd8); this.dry = lm(0xc49a5a);
    for (const s of world.sites) { const g = new THREE.Group(), p = world.pose(s.s - 6); g.position.set(s.center[0], 0, s.center[1]); g.rotation.y = Math.atan2(-p.rx, -p.rz); g.updateMatrixWorld(true); this.lots.push(g); this.group.add(g); }
    this.makeWreck(); this.makeYard(); this.makeCrane(); this.lots[0]!.add(this.wreck, this.extra);
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = shadows; o.receiveShadow = true; } }); this.shadows = shadows;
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

  // ---- المخبز
  private makeBakery(h: Hara) {
    const S = new Site(new THREE.Group()), W = 0xe9dcc0, D = 0xcdbf9f, C = 0xb7afa1, kit = () => new Kit(), P = this.plaster;
    S.add(this.mesh(kit().box(12.6, 0.24, 10.4, 0xb9b2a5, { p: [0, 0.12, -2.2] }).box(3, 0.12, 0.9, 0xa9a294, { p: [0, 0.06, 3.3] }), P), 0);
    const cols = kit(); for (const x of [-5.8, -1.7, 1.7, 5.8]) for (const z of [-7, 2.4]) cols.box(0.42, 3.7, 0.42, C, { p: [x, 2.05, z] }); S.add(this.mesh(cols, P), 0.08);
    S.add(this.mesh(kit().box(0.24, 3.6, 9.6, W, { p: [-5.9, 2.04, -2.3] }).box(0.24, 3.6, 9.6, W, { p: [5.9, 2.04, -2.3] }).box(11.8, 3.6, 0.24, D, { p: [0, 2.04, -7.1] }), P), 0.2);
    // الواجهة: فتحتا عرض وباب بالنص
    const f = kit(); for (const s of [1, -1]) f.box(3.7, 0.75, 0.24, W, { p: [s * 3.75, 0.6, 2.4] }).box(3.7, 0.7, 0.24, W, { p: [s * 3.75, 3.5, 2.4] }).box(0.35, 2.3, 0.24, W, { p: [s * 1.75, 2.05, 2.4] }).box(0.3, 2.3, 0.24, W, { p: [s * 5.65, 2.05, 2.4] }).box(3.6, 0.09, 0.42, 0xd9d3c4, { p: [s * 3.75, 1.01, 2.5] }); f.box(3.2, 0.8, 0.24, W, { p: [0, 3.45, 2.4] }); S.add(this.mesh(f, P), 0.3);
    S.add(this.mesh(kit().box(12.6, 0.28, 10.2, C, { p: [0, 3.98, -2.2] }), P), 0.4, 'drop');
    const u = kit(), uw = 0xe2d3b4; u.box(0.22, 3, 7, uw, { p: [-5.5, 5.6, -3.4] }).box(0.22, 3, 7, uw, { p: [5.5, 5.6, -3.4] }).box(11, 3, 0.22, D, { p: [0, 5.6, -6.8] }); for (const [x, w] of [[-4.95, 0.9], [0, 4.6], [4.95, 0.9]] as const) u.box(w, 3, 0.22, uw, { p: [x, 5.6, 0] }); for (const s of [1, -1]) u.box(2.3, 0.9, 0.22, uw, { p: [s * 3.4, 4.55, 0] }).box(2.3, 0.6, 0.22, uw, { p: [s * 3.4, 6.8, 0] }).box(2.4, 0.08, 0.4, 0xd9d3c4, { p: [s * 3.4, 5.02, 0.08] }); S.add(this.mesh(u, P), 0.5);
    const roof = kit().box(11.6, 0.25, 7.6, C, { p: [0, 7.2, -3.4] }); for (const [x, z, w, d] of [[0, 0.3, 11.6, 0.18], [0, -7.1, 11.6, 0.18], [5.7, -3.4, 0.18, 7.6], [-5.7, -3.4, 0.18, 7.6]] as const) roof.box(w, 0.7, d, uw, { p: [x, 7.6, z] }); S.add(this.mesh(roof, P), 0.58, 'drop');
    // درابزين السطح الأمامي والمدخنة والخزان وألواح
    const rail = kit(); for (let i = 0; i <= 40; i++) rail.box(0.035, 0.8, 0.035, 0x31556e, { p: [i * 0.3 - 6, 4.5, 2.7] }); rail.box(12.1, 0.06, 0.06, 0x31556e, { p: [0, 4.92, 2.7] }).cyl(0.24, 0.28, 2.4, 0xa9654a, { p: [3.9, 8.5, -5.6] }, 12).cyl(0.34, 0.34, 0.12, 0x6f6a62, { p: [3.9, 9.7, -5.6] }, 12).add(turned([[0, 0], [0.55, 0], [0.57, 0.9], [0.44, 1.1], [0.14, 1.2], [0, 1.2]], 1, 14), 0x24282a, { p: [-4, 7.4, -5.4] }); for (let i = 0; i < 4; i++) rail.box(1.05, 0.05, 1.8, 0x1c2b46, { p: [-1.9 + i * 1.12, 7.95, -3], r: [0.45, 0, 0] }); S.add(this.mesh(rail), 0.66, 'drop');
    // داخل المحل: فرن، ورفوف خبز، وضوء دافئ
    const warm = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 3.3), new THREE.MeshStandardMaterial({ color: 0xe9c999, emissive: 0xffb25c, emissiveIntensity: this.night ? 0.9 : 0.28 })); warm.position.set(0, 2, -3.6); S.add(warm, 0.7, 'pop');
    const inn = kit().rbox(2.6, 1.9, 1.5, 0.06, 0xb9bdb9, { p: [-3.7, 1.2, -2.4] }).box(1.8, 0.5, 0.04, 0x1d1f20, { p: [-3.7, 1.35, -1.63] }).box(1.7, 0.14, 0.05, 0xff8a2c, { p: [-3.7, 1.2, -1.62] }).box(0.16, 1.1, 0.16, 0x9a9f9b, { p: [-3.7, 2.7, -2.4] }).box(3.2, 0.95, 0.7, 0x9a7146, { p: [0.4, 0.7, 0.2] });
    for (let y = 0; y < 3; y++) { inn.box(3.3, 0.05, 0.8, 0x9a7146, { p: [3.75, 1.05 + y * 0.72, 1.4], r: [0.18, 0, 0] }); for (let i = 0; i < 16; i++) inn.ball(0.17, [0xd9a35a, 0xc98b43, 0xe3b673][(i + y) % 3]!, { p: [2.35 + (i % 8) * 0.4, 1.16 + y * 0.72 + (i < 8 ? 0.05 : -0.05), 1.2 + Math.floor(i / 8) * 0.4], s: y === 1 ? [1.1, 0.35, 1.1] : [0.75, 0.55, 1.25] }, 9, 6); }
    for (let i = 0; i < 12; i++) inn.ball(0.16, 0xdba861, { p: [-5 + (i % 6) * 0.42, 1.2 + Math.floor(i / 6) * 0.1, 1.7], s: [1.15, 0.3, 1.15] }, 9, 6); inn.box(2.9, 0.06, 0.7, 0x9a7146, { p: [-3.9, 1.06, 1.7] }); S.add(this.mesh(inn), 0.72, 'pop');
    // الشبابيك الأربعة: كل واحد وصل سليمًا زجاج، والمكسور نايلون ملصوق
    const glass = new THREE.MeshStandardMaterial({ color: 0xbfdde2, transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0.5, depthWrite: false }), upper = new THREE.MeshStandardMaterial({ color: 0x3c5560, roughness: 0.1, metalness: 0.5, emissive: 0xffb25c, emissiveIntensity: this.night ? 0.7 : 0 }), nylon = new THREE.MeshStandardMaterial({ color: 0xd9dfdc, transparent: true, opacity: 0.86, roughness: 0.35, side: THREE.DoubleSide });
    for (const [i, [x, y, z, w, hh]] of ([[-3.72, 2.08, 2.42, 3.5, 2.1], [3.72, 2.08, 2.42, 3.5, 2.1], [-3.4, 5.75, 0.02, 2.3, 1.45], [3.4, 5.75, 0.02, 2.3, 1.45]] as const).entries()) {
      const g = new THREE.Group(), ok = h.windows[i] ?? true, k = kit(), c = ok ? 0xf0efe9 : 0x9a7850; g.position.set(x, y, z);
      if (ok) { for (const s of [1, -1]) k.box(0.07, hh, 0.1, c, { p: [(s * w) / 2, 0, 0] }).box(w, 0.07, 0.1, c, { p: [0, (s * hh) / 2, 0] }); k.box(0.06, hh, 0.08, c); } else { k.box(w * 1.1, 0.09, 0.05, c, { p: [0, 0.1, 0.1], r: [0, 0, 0.5] }).box(w * 1.1, 0.09, 0.05, c, { p: [0, 0, 0.09], r: [0, 0, -0.5] }); for (const s of [1, -1]) k.box(w, 0.09, 0.03, 0xc4a04a, { p: [0, (s * hh) / 2.1, 0.06] }); }
      g.add(this.mesh(k)); const geo = new THREE.PlaneGeometry(w, hh, ok ? 1 : 12, ok ? 1 : 6); if (!ok) { const p = geo.attributes.position!; for (let j = 0; j < p.count; j++) p.setZ(j, Math.sin(j * 2.3) * 0.045); geo.computeVertexNormals(); } g.add(new THREE.Mesh(geo, ok ? (i < 2 ? glass : upper) : nylon)); S.add(g, 0.78 + i * 0.03, 'pop');
    }
    S.add(this.mesh(kit().box(1.15, 2.3, 0.07, 0x31556e, { p: [-1.25, 1.35, 2.95], r: [0, 1.15, 0] }).box(0.8, 1.2, 0.08, 0x9fc0c6, { p: [-1.25, 1.6, 2.95], r: [0, 1.15, 0] })), 0.9, 'pop');
    // المظلة المخططة واللافتة
    const aw = new THREE.Group(), stripes = kit(), col = AWNINGS[h.awning] ?? AWNINGS[0]; for (let i = 0; i < 22; i++) stripes.box(0.56, 0.04, 1.9, i % 2 ? 0xf3efe2 : col, { p: [i * 0.56 - 5.88, 0, 0.9], r: [0.3, 0, 0] }).box(0.56, 0.3, 0.03, i % 2 ? 0xf3efe2 : col, { p: [i * 0.56 - 5.88, -0.42, 1.82] }); for (const x of [-5.6, 5.6]) stripes.box(0.04, 0.04, 1.9, 0x555b5a, { p: [x, -0.35, 0.9] }); aw.add(this.mesh(stripes)); aw.position.set(0, 3.42, 2.5); S.add(aw, 0.92, 'pop');
    const board = label([{ text: 'مخبز الحارة', size: 104, color: '#fff6df' }], 1024, 157, `#${col.toString(16).padStart(6, '0')}`, FONT, '#fff6df'), sign = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.98, 0.14), [0, 1, 2, 3, 4, 5].map((i) => i === 4 ? new THREE.MeshStandardMaterial({ map: board, emissiveMap: board, roughness: 0.7, emissive: 0xffffff, emissiveIntensity: this.night ? 0.55 : 0 }) : new THREE.MeshStandardMaterial({ color: 0x4a4f50 }))); sign.position.set(0, 4.6, 2.95); S.add(sign, 0.95, 'drop');
    S.root.position.z = 1.2; this.smoke = smokePlumes([new THREE.Vector3(3.9, 9.8, -5.6)], this.night); if (this.smoke) { S.root.add(this.smoke); } return S;
  }

  // ---- الملعب
  private makePlay(h: Hara) {
    const S = new Site(new THREE.Group()), kit = () => new Kit();
    const turf = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (g) => { g.fillStyle = '#5b8f45'; g.fillRect(0, 0, 256, 256); const r = rng(3); for (let i = 0; i < 5200; i++) { const v = r(); g.fillStyle = `rgb(${70 + v * 50},${118 + v * 50},${50 + v * 34})`; g.fillRect(r() * 256, r() * 256, 1.6, 4); } }), roughness: 1 }); turf.map!.wrapS = turf.map!.wrapT = THREE.RepeatWrapping; turf.map!.repeat.set(2, 3);
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.09, 12.5), turf); m.position.set(-6.2 + i * 4.12, 0.08, -1); m.receiveShadow = true; S.add(m, 0.02 + i * 0.07, 'pop'); }
    const track = kit(); track.cyl(1.5, 1.5, 0.03, 0xb9673f, { p: [4.6, 0.14, -4.2] }, 26).cyl(2.6, 2.6, 0.03, 0xc98a4a, { p: [-4.2, 0.14, -3.6] }, 30).cyl(1.1, 1.1, 0.03, 0x4a86a8, { p: [0.6, 0.14, 1.8] }, 24); S.add(this.mesh(track), 0.3, 'pop');
    // سور خلفي يستقبل الجدارية
    S.add(this.mesh(kit().box(17, 2.5, 0.25, 0xddd4c0, { p: [0, 1.25, -8] }).box(17.3, 0.14, 0.4, 0xb9b0a0, { p: [0, 2.55, -8] }), this.plaster), 0.25);
    // الأرجوحة: إطار وثلاثة مقاعد تتحرك
    const fr = kit(); for (const x of [-2.6, 2.6]) for (const s of [1, -1]) fr.cyl(0.065, 0.065, 3, x < 0 ? 0xc4472a : 0x1f4e9c, { p: [x - 4.2, 1.5, s * 0.6 - 3.6], r: [s * -0.4, 0, 0] }, 9); fr.cyl(0.07, 0.07, 5.4, 0xe0a52c, { p: [-4.2, 2.85, -3.6], r: [0, 0, 1.5708] }, 9); S.add(this.mesh(fr), 0.45);
    for (const [i, x] of [-1.5, 0, 1.5].entries()) { const o = new THREE.Group(); o.position.set(x - 4.2, 2.82, -3.6); o.add(this.mesh(kit().box(0.56, 0.05, 0.26, 0x26302f, { p: [0, -2.15, 0] }).cyl(0.014, 0.014, 2.15, 0x8c9391, { p: [0.25, -1.07, 0] }, 4).cyl(0.014, 0.014, 2.15, 0x8c9391, { p: [-0.25, -1.07, 0] }, 4))); S.add(o, 0.52 + i * 0.03, 'pop'); this.swings.push({ o, k: i * 1.7 }); }
    // السحسيلة: درج ومنصة ومجرى
    const sl = kit(); for (const x of [-0.45, 0.45]) for (const z of [-1.1, -0.1]) sl.cyl(0.05, 0.05, 2.9, 0x1f4e9c, { p: [4.6 + x, 1.45, -5 + z] }, 7); sl.box(1, 0.08, 1.1, 0xe0a52c, { p: [4.6, 1.75, -5.6] }); for (let i = 0; i < 6; i++) sl.box(0.85, 0.05, 0.14, 0xe0a52c, { p: [4.6, 0.28 + i * 0.28, -6.9 + i * 0.14] }); for (const x of [-0.45, 0.45]) sl.box(0.05, 0.05, 1.1, 0xc4472a, { p: [4.6 + x, 2.5, -5.6] }).box(0.05, 2.1, 0.06, 0xc4472a, { p: [4.6 + x, 0.9, -6.55], r: [0.46, 0, 0] });
    sl.box(0.8, 0.05, 3.5, 0xf0bf3c, { p: [4.6, 1.02, -3.55], r: [0.48, 0, 0] }).box(0.8, 0.05, 0.8, 0xf0bf3c, { p: [4.6, 0.22, -1.7] }); for (const x of [-0.42, 0.42]) sl.box(0.06, 0.26, 3.5, 0xc4472a, { p: [4.6 + x, 1.12, -3.55], r: [0.48, 0, 0] }); for (let i = 0; i < 2; i++) sl.add(new THREE.ConeGeometry(0.95, 0.7, 4), 0xc4472a, { p: [4.6, 3.2, -5.6], r: [0, 0.785, 0] }); S.add(this.mesh(sl), 0.62);
    // دواليب ملوّنة بدل السور الأمامي، ومقاعد، وشتلات
    const ty = kit(); for (let i = 0; i < 15; i++) if (i < 6 || i > 8) ty.add(new THREE.TorusGeometry(0.42, 0.13, 7, 14, Math.PI), [0xc4472a, 0xe0a52c, 0x1f4e9c, 0x2f7d4f, 0xf1ece0][i % 5]!, { p: [i * 1.1 - 7.7, 0.05, 5.4] }); for (const x of [-6.8, 7.2]) ty.box(0.5, 0.07, 1.9, 0x8f6f49, { p: [x, 0.5, 1.6] }).box(0.07, 0.5, 1.9, 0x8f6f49, { p: [x + Math.sign(x) * 0.26, 0.82, 1.6], r: [0, 0, Math.sign(x) * -0.12] }).box(0.45, 0.46, 0.12, 0xaaa294, { p: [x, 0.24, 0.9] }).box(0.45, 0.46, 0.12, 0xaaa294, { p: [x, 0.24, 2.3] }); S.add(this.mesh(ty), 0.74, 'pop');
    for (const [i, [x, z]] of ([[-7.4, -6], [7.4, -6.2], [7.3, 4.3]] as const).entries()) { const k = kit(), g = new THREE.Group(); const ok = h.trees[i] ?? true; trunk(k, 0, 0, 0.85, ok); k.cyl(0.5, 0.55, 0.2, 0x8a6a48, { p: [0, 0.12, 0] }, 12); g.position.set(x, 0.05, z); g.add(this.mesh(k), this.leaves(0, 0, 0.85, ok)); S.add(g, 0.84 + i * 0.03, 'pop'); }
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), new THREE.MeshStandardMaterial({ map: canvasTex(64, 32, (g) => { g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, 64, 32); g.fillStyle = '#23272a'; for (let i = 0; i < 10; i++) g.fillRect((i % 5) * 13 + (i > 4 ? 6 : 0), i > 4 ? 19 : 6, 6, 6); }), roughness: 0.6 })); b.position.set(0.6, 0.27, 1.8); b.castShadow = this.shadows; this.ball = b; S.add(b, 0.95, 'pop'); return S;
  }

  // ---- لمسات الشارع من الأرباح
  private makeTouches(h: Hara) {
    const has = (t: Hara['touches'][number]) => h.touches.includes(t), B = this.lots[1]!, A = this.lots[0]!, toA = (x: number, y: number, z: number) => A.worldToLocal(B.localToWorld(new THREE.Vector3(x, y, z))), far = toA(-9, 0, 0).x, k = new Kit(), g = this.extra, bulbs: Vec3[] = [], pools: Vec3[] = [];
    if (has('lights')) { const wire: number[] = [], n = 6; for (let i = 0; i <= n; i++) { const x = 9 + ((far - 9) * i) / n; k.cyl(0.055, 0.07, 5.4, 0x31556e, { p: [x, 2.7, 10.6] }, 7).cyl(0.055, 0.07, 5.4, 0x31556e, { p: [x, 2.7, 26] }, 7); if (i === n) break; const x2 = 9 + ((far - 9) * (i + 1)) / n; for (const [a, b, m] of [[[x, 10.6], [x2, 26], 26], [[x, 10.6], [x2, 10.6], 11]] as [[number, number], [number, number], number][]) { let p: Vec3 | null = null; for (let j = 0; j <= m; j++) { const q = j / m, c: Vec3 = [a[0] + (b[0] - a[0]) * q, 5.3 - Math.sin(q * Math.PI) * (m > 20 ? 0.9 : 0.5), a[1] + (b[1] - a[1]) * q]; if (p) wire.push(...p, ...c); p = c; if (j % 2) bulbs.push([c[0], c[1] - 0.12, c[2]]); } } } const l = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)), new THREE.LineBasicMaterial({ color: 0x23282b })); g.add(l); }
    if (has('trees')) for (const x of [8.6, -8.8, -13.5, -18.2, -23, far]) { trunk(k, x, 10.1, 1, true); g.add(this.leaves(x, 10.1, 1)); k.add(turned([[0.5, 0], [0.62, 0.5], [0.52, 0.5], [0.5, 0.42], [0, 0.42]], 1, 12), 0xb56a45, { p: [x, 0.05, 10.1] }); }
    if (has('solar')) for (const x of [10.5, -9, -18.5, far + 1]) { k.cyl(0.06, 0.08, 5.6, 0x9aa09c, { p: [x, 2.8, 11.3] }, 8).box(0.06, 0.06, 1.7, 0x9aa09c, { p: [x, 5.4, 12.1] }).box(1, 0.05, 0.7, 0x1c2b46, { p: [x, 5.75, 11.2], r: [0.45, 0, 0] }).box(0.2, 0.08, 0.5, 0xe8ead9, { p: [x, 5.34, 12.8] }); bulbs.push([x, 5.28, 12.8]); pools.push([x, 0.12, 12.8]); }
    if (has('tea')) { for (const [x, z] of [[-4.3, 7.4], [-7, 6.6]] as const) { k.cyl(0.5, 0.5, 0.05, 0xd9d4c6, { p: [x, 0.72, z] }, 16).cyl(0.04, 0.04, 0.7, 0x4a4f50, { p: [x, 0.36, z] }, 6); for (const a of [0.4, 2.5, 4.6]) { const X = x + Math.cos(a) * 0.95, Z = z + Math.sin(a) * 0.95; k.box(0.44, 0.05, 0.44, 0x1f4e9c, { p: [X, 0.46, Z], r: [0, -a, 0] }).box(0.05, 0.5, 0.44, 0x1f4e9c, { p: [X + Math.cos(a) * 0.22, 0.74, Z + Math.sin(a) * 0.22], r: [0, -a, 0] }); for (const q of [-0.17, 0.17]) for (const w of [-0.17, 0.17]) k.box(0.04, 0.46, 0.04, 0x1f4e9c, { p: [X + q, 0.23, Z + w] }); } k.cyl(0.1, 0.13, 0.2, 0x8d9896, { p: [x, 0.85, z] }, 10).cyl(0.035, 0.03, 0.09, 0xb5642c, { p: [x + 0.24, 0.79, z + 0.1] }, 8).cyl(0.035, 0.03, 0.09, 0xb5642c, { p: [x - 0.2, 0.79, z + 0.2] }, 8); } }
    if (h.touches.some((t) => t !== 'mural' && t !== 'truck')) g.add(this.mesh(k));
    if (bulbs.length) { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(this.night ? 0.075 : 0.055, 8, 6), new THREE.MeshBasicMaterial({ color: this.night ? 0xffdf9c : 0xf6ecd2 }), bulbs.length), M = new THREE.Matrix4(); bulbs.forEach((b, i) => m.setMatrixAt(i, M.makeTranslation(...b))); g.add(m); }
    if (this.night) for (const p of [...pools, ...(h.done.bakery ? [[-0, 0.3, 6.6] as Vec3] : []), ...(has('lights') ? [0, 1, 2, 3].map((i): Vec3 => [2 + ((far - 2) * i) / 3, 0.1, 17]) : [])]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow(), color: 0xffb866, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); q.position.set(...p); g.add(q); }
    if (has('mural') && h.done.play) { const m = new THREE.Mesh(new THREE.PlaneGeometry(16.6, 2.3), new THREE.MeshStandardMaterial({ map: mural(), roughness: 0.95 })); m.position.copy(toA(0, 1.25, -7.85)); m.rotation.y = B.rotation.y - A.rotation.y; g.add(m); }
  }

  // ---- الناس: يزيدون كلما رجعت الحارة
  private people(h: Hara) {
    const C = this.world.crowd, r = rng(97), put = (i: number, look: Look, x: number, z: number, face: number, pose = 0) => { const v = this.at(i, x, 0, z), p = C.add(r, look, v.x, v.z, this.lots[i]!.rotation.y + face); p.pose = pose; this.folk.push(p); return p; };
    for (const p of this.folk) C.remove(p); this.folk = []; this.runners = []; for (const s of this.swings) delete s.rider;
    for (const [i, s] of this.world.sites.entries()) { const on = i === 2 || !h.done.bakery || !h.done.play; for (const [j, p] of [s.crew.samar, s.crew.hamoudeh, s.crew.layan].entries()) { const v = i === 2 ? this.at(2, 3 + j * 1.4, 0, 3.5 + j * 0.7) : this.at(i, 6.4 + j * 1.3, 0, 8.2 - j * 0.5); p.x = v.x; p.z = v.z; p.h = this.lots[i]!.rotation.y + 0.5 - j * 0.6; p.visible = on; p.stride = 0; p.pose = 0; } }
    put(0, 'elder', -6.4, 9.3, 0.4); put(1, 'boy', 5.6, 9, -0.5);
    if (h.done.rubble) put(0, 'woman', -8, 8.9, 1.2);
    if (h.done.bakery) { put(0, 'man', 0.5, 2.7, 0).y = 0.24; for (let i = 0; i < 4; i++) put(0, (['woman', 'boy', 'man', 'elderW'] as Look[])[i]!, 0.9 + i * 0.95, 5.6 + (i % 2) * 0.15, i ? -1.57 : Math.PI); put(0, 'girl', -2.6, 8.4, 0.9, 1); }
    if (h.done.play) {
      for (const [i, look] of (['girl', 'boy'] as Look[]).entries()) this.swings[i * 2]!.rider = put(1, look, 0, 0, 0);
      for (let i = 0; i < 3; i++) { const p = put(1, i % 2 ? 'girl' : 'boy', 0, 0, 0); p.stride = 0.9; this.runners.push({ p, a: i * 2.1, r: 2.1 + i * 0.35 }); } put(1, 'boy', 4.6, -7.5, 0); put(1, 'elderW', 6.1, 1.5, -1.3); put(1, 'man', -5.6, 2.6, 1);
    }
    if (h.touches.includes('tea')) { put(0, 'elder', -5.2, 8.1, -2.2); put(0, 'man', -3.2, 8, 2.4); }
    if (h.party) for (let i = 0; i < 9; i++) put(i % 2, (['man', 'woman', 'elder', 'girl', 'boy', 'elderW'] as Look[])[i % 6]!, -7.5 + i * 1.7, 9.1 + (i % 3) * 0.5, Math.PI + (i - 4) * 0.2, i % 4 === 1 ? 2 : 0);
  }

  /** يعيد بناء ما تغيّر. k لجزء الإعمار الجاري، فيظهر من الصفر. */
  refresh(h: Hara, fresh?: JobId) {
    for (const s of [this.bakery, this.play]) if (s) this.clear(s.root); for (const o of [...this.extra.children]) this.clear(o);
    this.swings = []; this.ball = null; this.smoke = null; this.heap(h.left); this.wreck.visible = h.left > 0;
    this.bakery = this.makeBakery(h); this.play = this.makePlay(h); this.lots[0]!.add(this.bakery.root); this.lots[1]!.add(this.play.root);
    this.bakery.root.visible = h.done.bakery; this.play.root.visible = h.done.play; this.bakery.show(fresh === 'bakery' ? 0 : 1); this.play.show(fresh === 'play' ? 0 : 1);
    this.makeTouches(h); this.people(h); if (fresh === 'bakery' || fresh === 'play') this.hide(fresh); this.update(0);
  }
  /** يحرّر ما يُستبدل، ويُبقي الخامتين المشتركتين فلا يُعاد تجهيزهما. */
  private clear(root: THREE.Object3D) { root.traverse((o) => { const m = o as THREE.Mesh; if ([this.matte, this.plaster, this.leaf, this.dry].includes(m.material as THREE.MeshStandardMaterial)) m.material = []; if (m.geometry === this.crown) m.geometry = new THREE.BufferGeometry(); }); purge(root); }
  /** أثناء البناء لا أحد داخل القطعة حتى تكتمل. */
  private held: Person[] = [];
  private hide(j: JobId) { const i = j === 'bakery' ? 0 : 1, c = this.world.sites[i]!.center; this.held = this.folk.filter((p) => Math.hypot(p.x - c[0], p.z - c[1]) < 9.5 || this.runners.some((q) => q.p === p && i === 1) || this.swings.some((q) => q.rider === p && i === 1)); for (const p of this.held) p.visible = false; for (const p of Object.values(this.world.sites[i]!.crew)) p.visible = true; }
  heap(left: number) { this.heaps.forEach((g, i) => (g.visible = i < left)); }
  /** تقدّم الإعمار من 0 إلى 1. */
  grow(j: 'bakery' | 'play', k: number) { (j === 'bakery' ? this.bakery : this.play).show(k); if (this.smoke && j === 'bakery') this.smoke.visible = k > 0.98; if (k >= 1 && this.held.length) { for (const p of this.held) p.visible = true; this.held = []; } }
  update(dt: number) {
    this.t += dt; if (this.smoke) (this.smoke.material as THREE.ShaderMaterial).uniforms.t!.value += dt;
    const B = this.lots[1]!, h = B.rotation.y;
    for (const s of this.swings) { const a = s.rider ? Math.sin(this.t * 2.1 + s.k) * 0.52 : Math.sin(this.t * 1.3 + s.k) * 0.05; s.o.rotation.x = a; if (s.rider) { const q = this.play.root.localToWorld(new THREE.Vector3(s.o.position.x, 2.82 - Math.cos(a) * 2.02, s.o.position.z - Math.sin(a) * 2.02)); s.rider.x = q.x; s.rider.z = q.z; s.rider.y = q.y - 0.02; s.rider.h = h; s.rider.stride = 0; } }
    for (const q of this.runners) { q.a += dt * 0.62; const v = this.at(1, 0.6 + Math.cos(q.a) * q.r, 0, 1.8 + Math.sin(q.a) * q.r * 0.75); q.p.x = v.x; q.p.z = v.z; q.p.y = 0.12; q.p.h = h - q.a; }
    if (this.ball && this.runners.length) { const a = this.t * 0.9; this.ball.position.set(0.6 + Math.cos(a) * 0.9, 0.27 + Math.abs(Math.sin(this.t * 3.2)) * 0.25, 1.8 + Math.sin(a * 1.3) * 0.7); this.ball.rotation.x += dt * 5; }
  }
  /** نقاط نظر ثابتة: الشارع كله، أو قطعة، بحسب اتجاه الشاشة. */
  eye(what: JobId | 'all', port: boolean): [THREE.Vector3, THREE.Vector3] {
    if (what === 'rubble' || what === 'all') return port ? [this.at(0, 15, 8.5, 27), this.at(0, -15, 1.5, 1)] : [this.at(0, 15, 8.2, 22), this.at(0, -11.5, 1.2, 1)];
    const i = what === 'bakery' ? 0 : 1; return port ? [this.at(i, 4, 7.6, 25), this.at(i, -0.5, 2.6, 0)] : [this.at(i, 6.5, 4.8, 23), this.at(i, -0.5, i ? 1.8 : 3, 0)];
  }
  dispose() { const C = this.world.crowd; for (const p of this.folk) C.remove(p); this.group.removeFromParent(); purge(this.group); }
}
