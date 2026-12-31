import { translucent } from '../core/post';
import * as THREE from 'three';
import { Kit, turned, loft, type Vec3 } from './build';
import { weather } from './surface';
import { coarse } from './props';
import { pick, type Rng } from '../core/math';

export type Look = 'man' | 'woman' | 'elder' | 'elderW' | 'boy' | 'girl' | 'crewMan' | 'crewWoman' | 'abuAbed' | 'umKhalil';
export const LOOKS: Look[] = ['man', 'woman', 'elder', 'elderW', 'boy', 'girl', 'crewMan', 'crewWoman', 'abuAbed', 'umKhalil'];
const DYE = 10, SCARF = 20; // رؤوس تُصبغ بلون ملابس كل نسخة
const LEG_L = 1, LEG_R = 2, ARM_L = 3, ARM_R = 4, STEP_L = 5, STEP_R = 6; // خطوة قصيرة تحت الثوب

/** وجوه بسيطة بملامح هادئة، وملابس مختلفة حسب العمر. الطول بالمتر. */
function figure(look: Look, vest: number): THREE.BufferGeometry {
  const k = new Kit(true);
  const child = look === 'boy' || look === 'girl', female = look === 'woman' || look === 'elderW' || look === 'girl' || look === 'crewWoman' || look === 'umKhalil';
  const old = look === 'elder' || look === 'elderW' || look === 'umKhalil';
  const crew = look.startsWith('crew') || look === 'abuAbed' || look === 'umKhalil';
  const robe = look === 'elder' || look === 'elderW' || look === 'woman' || look === 'umKhalil';
  const skin = ['man', 'girl', 'abuAbed'].includes(look) ? 0xb98660 : ['elder', 'boy', 'crewWoman'].includes(look) ? 0xc39470 : 0xcb9d79;
  const stout = look === 'abuAbed' ? 1.22 : look === 'umKhalil' ? 1.14 : 1;
  const cloth = 0xffffff, trousers = look === 'man' ? 0x3d4656 : look === 'boy' ? 0x4b5f7d : look === 'abuAbed' ? 0x5c5142 : 0x3b3f47;

  // الساقان والحذاء
  for (const [s, L] of [[1, robe ? STEP_L : LEG_L], [-1, robe ? STEP_R : LEG_R]] as const) {
    if (!robe) {
      k.add(turned([[0.058, 0.08], [0.062, 0.3], [0.076, 0.5], [0.095, 0.78], [0.1, 0.9]], 1, 7), trousers, { p: [s * 0.095 * stout, 0, 0], limb: L });
    } else k.cyl(0.05, 0.05, 0.22, old ? 0x4b433b : 0x2f2b2b, { p: [s * 0.08, 0.15, 0], limb: L }, 8);
    k.add(loft([{ z: -0.09, w: 0.04, y0: 0.005, y1: 0.09, r: 0.03 }, { z: 0.03, w: 0.05, y0: 0.005, y1: 0.1, r: 0.035 }, { z: 0.17, w: 0.035, y0: 0.005, y1: 0.05, r: 0.02 }]), child ? 0xe9e6df : 0x38302a, { p: [s * 0.095 * stout, 0, 0], limb: L });
  }
  // الجذع أو الثوب
  const torso: [number, number][] = robe
    ? [[female ? 0.27 : 0.23, 0.12], [0.24, 0.4], [0.205, 0.75], [0.2, 0.98], [0.19, 1.15], [0.205, 1.32], [0.17, 1.42], [0.06, 1.47]]
    : look === 'girl' ? [[0.27, 0.62], [0.2, 0.85], [0.165, 1.02], [0.18, 1.3], [0.15, 1.4], [0.055, 1.45]]
      : [[0.17, 0.84], [0.182, 0.9], [0.175, 1.05], [0.2, 1.3], [0.185, 1.39], [0.06, 1.47]];
  k.add(turned(torso.map(([a, b]) => [a * stout, b]), 0.66, 11), cloth, { limb: DYE });
  if (!robe && look !== 'girl') k.add(turned([[0.176 * stout, 0.86], [0.182 * stout, 0.9]], 0.67, 9), 0x2f2822);
  if (look === 'elderW' || look === 'umKhalil') { // تطريز على صدر الثوب
    k.box(0.15, 0.24, 0.012, 0x9c2436, { p: [0, 1.2, 0.128 * stout], r: [-0.05, 0, 0] });
    for (let i = 0; i < 6; i++) k.box(0.022, 0.022, 0.014, i % 2 ? 0xe0b04a : 0x2f7d4f, { p: [i % 2 ? 0.035 : -0.035, 1.11 + i * 0.036, 0.131 * stout], r: [0, 0, 0.78] });
  }
  if (crew) {
    k.add(turned([[0.196 * stout, 0.88], [0.194 * stout, 1.02], [0.22 * stout, 1.28], [0.205 * stout, 1.39], [0.1, 1.455]], 0.68, 11), vest);
    for (const y of [0.98, 1.12]) k.add(turned([[(y < 1 ? 0.2 : 0.208) * stout, y], [(y < 1 ? 0.202 : 0.212) * stout, y + 0.04]], 0.685, 11), 0xe8e6d8);
    k.box(0.012, 0.5, 0.012, 0xe8e6d8, { p: [0, 1.13, 0.146 * stout] });
  }
  // الذراعان
  for (const [s, L] of [[1, ARM_L], [-1, ARM_R]] as const) {
    const x = 0.215 * stout, sleeve = look === 'boy' || look === 'man' ? 1.18 : 0.93;
    const arm: [number, number][] = [[0.034, 0.86], [0.04, 1.02], [0.046, 1.12], [0.058, 1.3], [0.062, 1.37], [0.03, 1.42]];
    k.add(turned(arm.filter((a) => a[1] <= sleeve + 0.12), 1, 6), skin, { p: [s * x, 0, 0], r: [0, 0, s * 0.04], limb: L });
    k.add(turned(arm.filter((a) => a[1] >= sleeve - 0.08).map(([r, y]) => [r + 0.012, y] as [number, number]), 1, 6), cloth, { p: [s * x, 0, 0], r: [0, 0, s * 0.04], limb: L + DYE });
    k.ball(0.042, skin, { p: [s * (x - 0.03), 0.82, 0.01], s: [0.8, 1.25, 1], limb: L }, 6, 4);
  }
  // الرأس
  const hy = 1.6;
  k.cyl(0.05, 0.058, 0.12, skin, { p: [0, 1.48, 0] }, 9);
  k.add(turned([[0, -0.13], [0.045, -0.122], [0.078, -0.075], [0.097, 0], [0.1, 0.05], [0.082, 0.1], [0.045, 0.13], [0, 0.138]], 1.1, 10), skin, { p: [0, hy, 0.006] });
  k.ball(0.018, skin, { p: [0, hy - 0.012, 0.115], s: [0.9, 1.3, 1] }, 5, 4);
  for (const s of [1, -1]) {
    k.ball(0.0125, 0x2a1c14, { p: [s * 0.038, hy + 0.014, 0.1], s: [1.2, 1, 0.6] }, 5, 4).box(0.036, 0.007, 0.01, old ? 0xb9b2a6 : 0x2c1f17, { p: [s * 0.038, hy + 0.043, 0.102], r: [0, 0, s * -0.12] });
    if (!female) k.ball(0.022, skin, { p: [s * 0.099, hy, 0], s: [0.5, 1.1, 0.9] }, 5, 4);
  }
  k.box(0.036, 0.006, 0.008, 0x8c5241, { p: [0, hy - 0.063, 0.098] });
  const hair = old ? 0xd6d1c6 : 0x2a1e17;
  if (female && look !== 'girl') {
    const sc = look === 'woman' ? SCARF : 0, c = look === 'crewWoman' ? 0xe7ddc8 : look === 'umKhalil' ? 0xf1ede2 : look === 'elderW' ? 0xf0ebdf : 0xd8cbb8;
    // حجاب: غطاء حول الوجه ثم انسدال على الكتفين
    k.add(new THREE.SphereGeometry(0.122, 10, 7, Math.PI * 0.86, Math.PI * 1.28, 0, Math.PI * 0.86), c, { p: [0, hy + 0.012, -0.006], s: [0.98, 1.16, 1.1], limb: sc });
    k.add(new THREE.SphereGeometry(0.12, 10, 4, 0, Math.PI * 2, 0, Math.PI * 0.32), c, { p: [0, hy + 0.024, 0.012], s: [0.98, 1.13, 1.1], limb: sc });
    k.add(turned([[0.2, 1.31], [0.185, 1.39], [0.115, 1.455], [0.092, 1.5], [0.098, 1.53]], 0.82, 10), c, { p: [0, 0, 0.006], limb: sc });
  } else if (look === 'elder') {
    k.add(new THREE.SphereGeometry(0.118, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.45), 0xf3efe6, { p: [0, hy + 0.03, -0.004], s: [1, 1.05, 1.1] });
    k.add(turned([[0.2, 1.33], [0.17, 1.43], [0.13, 1.56], [0.12, 1.66]], 0.7, 10), 0xf3efe6, { p: [0, 0, -0.055] });
    for (const y of [0.075, 0.093]) k.add(new THREE.TorusGeometry(0.11, 0.0085, 4, 10), 0x211d1a, { p: [0, hy + y, 0.0], r: [Math.PI / 2, 0, 0], s: [1, 1.1, 1] });
    k.add(turned([[0, -0.15], [0.05, -0.135], [0.08, -0.08], [0.084, -0.045]], 1.1, 12), 0xe9e5db, { p: [0, hy - 0.004, 0.02] });
  } else if (look === 'abuAbed') {
    k.add(new THREE.SphereGeometry(0.113, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.46), 0xc7a24a, { p: [0, hy + 0.035, 0], s: [1, 1, 1.12] }).box(0.16, 0.012, 0.1, 0xb08d3c, { p: [0, hy + 0.045, 0.15], r: [0.18, 0, 0] });
    k.ball(0.036, 0x3a2f28, { p: [0, hy - 0.042, 0.103], s: [1.45, 0.42, 0.6] }, 9, 5);
    k.add(new THREE.SphereGeometry(0.105, 12, 5, Math.PI, Math.PI, Math.PI * 0.4, Math.PI * 0.28), 0x4a4038, { p: [0, hy + 0.01, -0.005], s: [1, 1, 1.12] });
  } else {
    k.add(new THREE.SphereGeometry(0.116, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.44), hair, { p: [0, hy + 0.03, -0.004], s: [1, 1.06, 1.12] });
    k.add(new THREE.SphereGeometry(0.115, 8, 4, Math.PI, Math.PI, Math.PI * 0.3, Math.PI * 0.4), hair, { p: [0, hy + 0.018, -0.008], s: [1, 1, 1.12] });
    if (look === 'girl') for (const s of [1, -1]) k.ball(0.05, hair, { p: [s * 0.12, hy - 0.02, -0.045], s: [0.8, 1.7, 0.8] }, 6, 4).ball(0.018, 0xc9405f, { p: [s * 0.112, hy + 0.045, -0.035] }, 6, 5);
    if (look === 'crewMan') k.add(turned([[0, -0.137], [0.05, -0.128], [0.084, -0.078], [0.09, -0.045]], 1.1, 12), 0x33261e, { p: [0, hy - 0.002, 0.012] });
  }
  if (look === 'elder' || look === 'elderW') k.cyl(0.013, 0.013, 0.86, 0x6e4a2c, { p: [-0.25, 0.43, 0.16] }, 7).add(new THREE.TorusGeometry(0.045, 0.013, 6, 10, Math.PI), 0x6e4a2c, { p: [-0.25, 0.86, 0.115], r: [0, Math.PI / 2, 0] });
  if (look === 'boy') k.rbox(0.24, 0.3, 0.12, 0.04, 0x2f6fa3, { p: [0, 1.16, -0.19] });
  const g = k.build();
  if (child) g.scale(0.7, 0.68, 0.7);
  else if (female) g.scale(0.95, 0.94, 0.95);
  return g;
}

export interface Person { look: Look; x: number; y: number; z: number; h: number; tilt: number; scale: number; dye: THREE.Color; phase: number; stride: number; /** 0 عادي، 1 يحمل، 2 يلوّح، 3 يحمل جالونات */ pose: number; visible: boolean }
const DYES = [0x5f7f95, 0x8a4a3c, 0x6b7f56, 0xb08a4c, 0x4c4560, 0x7c5a72, 0x3f6b66, 0xa9623a, 0x8d8573, 0x394f6d];
const ROBES = [0x2f2b3a, 0x6a3f4c, 0x35565f, 0x55583f, 0x7a6248, 0x2b3a5a, 0x7a4a34];

/** كل الناس عبر InstancedMesh واحد لكل هيئة، والمشي في الـ shader. */
export class Crowd {
  group = new THREE.Group();
  people: Person[] = [];
  private meshes = new Map<Look, { mesh: THREE.InstancedMesh; anim: THREE.InstancedBufferAttribute; dye: THREE.InstancedBufferAttribute }>();
  /** نسخ خفيفة بلا ظل لمن هم أبعد من بضعة عشر مترًا */ private lows = new Map<Look, { mesh: THREE.InstancedMesh; anim: THREE.InstancedBufferAttribute; dye: THREE.InstancedBufferAttribute }>();
  private vest: THREE.InstancedMesh;
  private boxes: THREE.InstancedMesh; /** جالونا ماء في اليدين */ private cans: THREE.InstancedMesh;
  constructor(vestColor: number, vestLabel: THREE.Texture, boxGeo: THREE.BufferGeometry, cap = 40, shadows = true) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
attribute float limb; attribute vec3 iAnim; attribute vec3 iDye;
mat3 rx(float a){float s=sin(a),c=cos(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}`)
        .replace('#include <color_vertex>', `#include <color_vertex>
if(limb>19.5) vColor.rgb=mix(iDye.gbr,vec3(.72,.62,.5),.35+.6*fract(iDye.r*37.))*1.1; else if(limb>9.5) vColor.rgb=iDye;`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
float lb=limb>19.5?0.:limb>9.5?limb-10.:limb; float sw=sin(iAnim.x)*iAnim.y; float ang=0.; float pv=.9;
if(lb>.5&&lb<1.5) ang=-sw*.62; else if(lb>1.5&&lb<2.5) ang=sw*.62;
else if(lb>4.5) ang=(lb<5.5?-sw:sw)*.2; else if(lb>2.5){pv=1.36; bool L=lb<3.5; ang=L?sw*.5:-sw*.5; if(iAnim.z>.5&&iAnim.z<1.5) ang=-1.18; else if(iAnim.z>2.5) ang*=.15; else if(iAnim.z>1.5&&!L) ang=-2.55+sin(iAnim.x*1.4)*.22;}
objectNormal=rx(ang)*objectNormal;`)
        .replace('#include <begin_vertex>', `vec3 transformed=position; transformed.y-=pv; transformed=rx(ang)*transformed; transformed.y+=pv; transformed.y+=abs(cos(iAnim.x))*.035*iAnim.y;`);
    };
    weather(mat, { photo: 'concrete', size: 0.55, amount: 0.38, bump: 0.004, dust: 0.12, local: true }); translucent(mat, 0.22, 'vec3(1.2, .8, .62)');
    for (const look of LOOKS) {
      const full = figure(look, vestColor), n = look === 'abuAbed' || look === 'umKhalil' ? 1 : look.startsWith('crew') ? 6 : cap;
      for (const [g, bag] of [[full, this.meshes], ...(n === cap ? [[coarse(full, 0.075), this.lows]] : [])] as [THREE.BufferGeometry, typeof this.meshes][]) {
      const mesh = new THREE.InstancedMesh(g, mat, n);
      const anim = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), dye = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      g.setAttribute('iAnim', anim); g.setAttribute('iDye', dye);
      mesh.castShadow = shadows && bag === this.meshes; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0;
      bag.set(look, { mesh, anim, dye });
      this.group.add(mesh); }
    }
    const vg = new THREE.PlaneGeometry(0.27, 0.12); vg.rotateY(Math.PI); vg.translate(0, 1.235, -0.158);
    this.vest = new THREE.InstancedMesh(vg, new THREE.MeshStandardMaterial({ map: vestLabel, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), 14);
    this.boxes = new THREE.InstancedMesh(boxGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 24);
    { const k = new Kit(); for (const [x, c] of [[0.27, 0xd9b03a], [-0.27, 0x2f6d9c]] as const) k.rbox(0.15, 0.3, 0.24, 0.035, c, { p: [x, 0.58, 0.02] }).cyl(0.02, 0.025, 0.05, 0x33312d, { p: [x, 0.745, 0.08] }, 5).box(0.025, 0.025, 0.13, c, { p: [x, 0.76, -0.02] }); this.cans = new THREE.InstancedMesh(k.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), 16); this.cans.castShadow = shadows; }
    for (const m of [this.vest, this.boxes, this.cans]) { m.frustumCulled = false; m.count = 0; this.group.add(m); }
    this.boxes.castShadow = shadows;
  }
  add(r: Rng, look: Look, x: number, z: number, h = 0): Person {
    const robe = ['woman', 'elder', 'elderW', 'umKhalil'].includes(look);
    const p: Person = { look, x, y: 0, z, h, tilt: 0, scale: 0.95 + r() * 0.1, dye: new THREE.Color(look === 'elder' ? pick(r, [0xd8d2c4, 0xb9ae9a, 0x8c8474]) : pick(r, robe ? ROBES : DYES)), phase: r() * 6, stride: 0, pose: 0, visible: true };
    this.people.push(p);
    return p;
  }
  remove(p: Person) { const i = this.people.indexOf(p); if (i >= 0) this.people.splice(i, 1); }
  update(dt: number, cx: number, cz: number, range: number, view: { x: number; z: number; dx: number; dz: number } | null = null) {
    const n = new Map<Look, number>(), nl = new Map<Look, number>(); let v = 0, b = 0, c = 0;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), t = new THREE.Vector3();
    for (const p of this.people) {
      p.phase += dt * (p.stride > 0 ? 7.5 : p.pose === 2 ? 5 : 1.2);
      if (!p.visible || Math.hypot(p.x - cx, p.z - cz) > range) continue;
      if (view && (p.x - view.x) * view.dx + (p.z - view.z) * view.dz < -9) continue; // خلف الكاميرا
      const eye = view ? Math.hypot(p.x - view.x, p.z - view.z) : 0;
      const far = eye > 21 && this.lows.has(p.look), slot = (far ? this.lows : this.meshes).get(p.look)!, cnt = far ? nl : n, i = cnt.get(p.look) ?? 0;
      if (i >= slot.mesh.instanceMatrix.count) continue;
      cnt.set(p.look, i + 1);
      m.compose(t.set(p.x, p.y, p.z), q.setFromEuler(e.set(0, p.h, p.tilt, 'YXZ')), s.setScalar(p.scale));
      slot.mesh.setMatrixAt(i, m);
      slot.anim.setXYZ(i, p.phase, p.stride, p.pose);
      slot.dye.setXYZ(i, p.dye.r, p.dye.g, p.dye.b);
      if ((p.look.startsWith('crew') || p.look === 'abuAbed') && v < 14) {
        const k = p.look === 'abuAbed' ? 1.2 : 1; this.vest.setMatrixAt(v++, new THREE.Matrix4().copy(m).scale(new THREE.Vector3(k, 1, k)));
      }
      if (p.pose === 3 && !far && c < 16) this.cans.setMatrixAt(c++, p.look === 'boy' || p.look === 'girl' ? new THREE.Matrix4().copy(m).scale(new THREE.Vector3(0.8, 0.72, 0.8)) : m);
      if (p.pose === 1 && b < 24) this.boxes.setMatrixAt(b++, new THREE.Matrix4().copy(m).multiply(new THREE.Matrix4().makeTranslation(...([0, 1.02, 0.52] as Vec3)).scale(new THREE.Vector3(0.62, 0.62, 0.62))));
    }
    for (const [bag, cnt] of [[this.meshes, n], [this.lows, nl]] as const) for (const [look, o] of bag) { o.mesh.count = cnt.get(look) ?? 0; o.mesh.visible = o.mesh.count > 0; o.mesh.instanceMatrix.needsUpdate = o.anim.needsUpdate = o.dye.needsUpdate = true; }
    this.vest.count = v; this.boxes.count = b; this.cans.count = c; this.cans.visible = c > 0; this.cans.instanceMatrix.needsUpdate = true; this.vest.visible = v > 0; this.boxes.visible = b > 0; this.vest.instanceMatrix.needsUpdate = this.boxes.instanceMatrix.needsUpdate = true;
  }
}
