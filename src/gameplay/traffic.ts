import * as THREE from 'three';
import { clamp, damp, pick, rng } from '../core/math';
import type { World } from '../world/world';
import { lightShadow } from '../world/build';
import { dusty } from '../vehicles/autobody';
import { coarse } from '../world/props';
import { trafficModel, type TrafficKind } from '../vehicles/street';
import { local, type Body } from '../vehicles/physics';

interface Car { kind: TrafficKind; s: number; dir: 1 | -1; v: number; max: number; off: number; x: number; z: number; h: number; wait: number; color: THREE.Color; len: number; cool: number; yield: number; /** أمتار رجوع باقية لفسح الطريق */ back: number; /** ثوانٍ وجهًا لوجه مع اللاعب */ jam: number; /** صبر السائق بالثواني قبل الزمور */ calm: number; brake: boolean }
const LEN: Record<TrafficKind, number> = { sedan: 2.1, van: 2.2, tuktuk: 1.5, cart: 2.4, moving: 2.4 };
const hubless = (g: THREE.BufferGeometry) => g.setAttribute('hub', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 3), 3));
/** سير خفيف على خط الرحلة: يلتزم المسرب، ويقف للناس وللاعب. */
export class Traffic {
  group = new THREE.Group(); cars: Car[] = [];
  /** عوائق متحركة أخرى: مركبة القافلة */ guests: { x: number; z: number }[] = [];
  /** جسم وزجاج ونسخة خفيفة بلا ظل للبعيد */ private mesh = new Map<TrafficKind, [THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh]>(); private r;
  constructor(private w: World, n: number, shadows: boolean) {
    this.r = rng(w.level.seed + 9);
    const skin = dusty(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.12 }), true), pane = new THREE.MeshStandardMaterial({ color: 0x2f3d43, roughness: 0.07, metalness: 0.15, envMapIntensity: 2.2 }), clear = new THREE.MeshStandardMaterial({ color: 0x8fa3a8, roughness: 0.08, transparent: true, opacity: 0.28, depthWrite: false });
    for (const k of ['sedan', 'van', 'tuktuk', 'cart', 'moving'] as const) {
      const m = trafficModel(k, true, true), low = k === 'sedan' || k === 'van' ? hubless(trafficModel(k, true, false, true).body) : coarse(m.body, 0.15), soft = lightShadow(m.body, low), roll = () => new THREE.InstancedBufferAttribute(new Float32Array(n), 1); soft.geometry.setAttribute('iRoll', roll()); low.setAttribute('iRoll', roll());
      const a = new THREE.InstancedMesh(soft.geometry, skin, n), b = new THREE.InstancedMesh(m.glass, k === 'tuktuk' ? clear : pane, n), l = new THREE.InstancedMesh(low, skin, n); soft.bind(a); l.setColorAt(0, new THREE.Color());
      a.castShadow = shadows; a.receiveShadow = true; a.setColorAt(0, new THREE.Color()); for (const q of [a, b, l]) { q.frustumCulled = false; q.count = 0; this.group.add(q); }
      this.mesh.set(k, [a, b, l]);
    }
    for (let i = 0; i < n; i++) this.cars.push(this.spawn(60 + i * 75, i));
  }
  private spawn(s: number, i: number): Car {
    const kind = (this.w.level.moving ? (['moving', 'sedan', 'moving', 'cart', 'moving'] as const) : ['sedan', 'tuktuk', 'moving', 'van', 'cart'] as const)[i % 5]!, dir = kind === 'tuktuk' ? 1 : -1;
    const col = kind === 'cart' || kind === 'moving' ? 0xffffff : kind === 'tuktuk' ? pick(this.r, [0xb5402f, 0x2f6fa3, 0x2f7d5f]) : pick(this.r, [0xe5e1d6, 0xd9b233, 0x9fa5a6, 0x5a2a28, 0x3d566d]);
    return { kind, s, dir, v: 4, max: kind === 'cart' || kind === 'moving' ? 2.6 : kind === 'tuktuk' ? 5 : 6.5 + this.r() * 2, off: 0, x: 0, z: 0, h: 0, wait: 0, color: new THREE.Color(col), len: LEN[kind], cool: 0, yield: 0, back: 0, jam: 0, calm: 2.5 + this.r() * 7, brake: false };
  }
  reset(s: number) { this.cars.forEach((c, i) => { c.s = s + 60 + i * 55; c.wait = c.back = c.jam = 0; this.place(c, 1); }); }
  private place(c: Car, dt: number) {
    const p = this.w.pose(c.s), e = this.w.roads.edges[this.w.roads.nearest(p.x, p.z)!.edge]!;
    const want = c.dir > 0 ? Math.min(2.5, p.hw * 0.46) : e.oneway ? -7.6 : -Math.min(2.6, p.hw * 0.5);
    // إذا تقابلت مع اللاعب في مكان ضيق تأخذ السيارة يمينها وتمر
    const side = c.wait > 2 || c.yield > 0 ? 1.7 * Math.sign(want) : 0; if (c.wait > 2) c.yield = 5; c.yield = Math.max(0, c.yield - dt); const goal = want + side;
    c.off = dt >= 1 ? want : damp(c.off, goal, 0.9, dt);
    c.x = p.x + p.rx * c.off; c.z = p.z + p.rz * c.off;
    const n = this.w.roads.push(c.x, c.z); if (n) { c.x += n[0]; c.z += n[1]; }
    const h = p.h + (c.dir < 0 ? Math.PI : 0), d = Math.atan2(Math.sin(h - c.h), Math.cos(h - c.h)); c.h += dt >= 1 ? d : clamp(d, -1.6 * dt, 1.6 * dt);
  }
  /** زمامير هذه الخطوة، تُفرّغ عند القراءة */ honks: { x: number; z: number; kind: TrafficKind }[] = [];
  /** زمور اللاعب: من أمامه يسمع ويفسح، وقليل الصبر يرد. */
  hear(b: Body) {
    for (const c of this.cars) { const dx = c.x - b.x, dz = c.z - b.z, u = dx * Math.sin(b.h) + dz * Math.cos(b.h); if (u < 0 || u > 22 || Math.abs(dx * Math.cos(b.h) - dz * Math.sin(b.h)) > 5) continue; if (c.yield <= 0) c.yield = 4; if (c.wait > 0.5 && c.jam > 1) c.jam = Math.max(c.jam, 5); if (c.calm < 4 && c.kind !== 'cart') this.honks.push({ x: c.x, z: c.z, kind: c.kind }); }
  }
  /** يرجع سرعة الاصطدام إن حدث، ويدفع اللاعب خارج السيارة. */
  update(dt: number, b: Body, s: number, truck: { front: number; rear: number }, trailer: [number, number][]): number {
    let hit = 0; const L = this.w.path.length;
    const mine: [number, number][] = [local(b.x, b.z, b.h, truck.front - 0.9, 0), local(b.x, b.z, b.h, 1.3, 0), local(b.x, b.z, b.h, -0.4, 0), ...trailer];
    this.cars.forEach((c, i) => {
      if (c.s < 12 || c.s > L - 12 || c.s < s - 70 || c.s > s + 230 || c.wait > 14) {
        const far = Math.hypot(c.x - b.x, c.z - b.z) > 55;
        if (far) { const q = s + (c.dir > 0 ? 75 : 130) + this.r() * 70; if (q < L - 20 && !this.cars.some((o) => o !== c && o.dir === c.dir && Math.abs(o.s - q) < 16)) { Object.assign(c, this.spawn(q, i)); this.place(c, 1); } else { c.v = 0; return; } }
      }
      let go: number = c.max;
      const f = [Math.sin(c.h), Math.cos(c.h)] as const;
      const ahead = (x: number, z: number, wide: number, range: number) => { const dx = x - c.x, dz = z - c.z, u = dx * f[0] + dz * f[1], v = Math.abs(dx * f[1] - dz * f[0]); if (u > 0 && u < c.len + range && v < wide) go = Math.min(go, Math.max(0, (u - c.len - 2.2) * 0.9)); };
      for (const m of mine) ahead(m[0], m[1], c.wait > 3 ? 1.45 : 1.9, 11);
      for (const g of this.guests) ahead(g.x, g.z, 1.7, 9);
      for (const o of this.cars) if (o !== c) { ahead(o.x, o.z, 1.7, 9); const gap = (o.s - c.s) * c.dir; if (o.dir === c.dir && gap > 0 && gap < 14) go = Math.min(go, Math.max(0, (gap - c.len - o.len - 1.6) * 0.8)); }
      for (const p of this.w.crowd.people) if (Math.abs(p.x - c.x) < 12 && Math.abs(p.z - c.z) < 12) ahead(p.x, p.z, 1.3, 8);
      // وجهًا لوجه مع اللاعب ولا أحد يقدر يمر: السيارة ومن خلفها يرجعون ويفسحون
      const facing = c.v < 0.8 && Math.abs(b.v) < 1 && Math.hypot(c.x - b.x, c.z - b.z) < 15 && f[0] * Math.sin(b.h) + f[1] * Math.cos(b.h) < 0.4; c.jam = Math.max(0, c.jam + (facing ? dt : -dt));
      if (c.back <= 0 && c.jam > 6) for (const o of this.cars) if (o === c || (o.dir === c.dir && (c.s - o.s) * c.dir > 0 && (c.s - o.s) * c.dir < 48)) { o.back = 9; o.wait = o.jam = 0; }
      if (c.back > 0) {
        go = 0; c.v = 0; c.wait = 0; const step = Math.min(c.back, 2 * dt); c.back -= step;
        if (!this.w.crowd.people.some((p) => { const u = (p.x - c.x) * f[0] + (p.z - c.z) * f[1]; return u < 0 && u > -c.len - 2.5 && Math.abs((p.x - c.x) * f[1] - (p.z - c.z) * f[0]) < 1.4; })) c.s = clamp(c.s - step * c.dir, 0, L);
      }
      c.brake = go < c.v - 0.25 || (c.v < 0.4 && c.back <= 0);
      const near = Math.hypot(c.x - b.x, c.z - b.z) < 13; if (near && c.kind !== 'cart' && c.wait > c.calm && Math.abs(b.v) < 1.5) { c.calm = c.wait + 5 + this.r() * 5; this.honks.push({ x: c.x, z: c.z, kind: c.kind }); }
      c.v = damp(c.v, go, go < c.v ? 5 : 1.2, dt); if (go < 0.3 && c.v < 0.3) { c.v = 0; if (c.back <= 0) c.wait += dt; } else c.wait = 0;
      c.s = clamp(c.s + c.v * c.dir * dt, 0, L); c.cool = Math.max(0, c.cool - dt); this.place(c, dt);
      for (const q of [c.len * 0.5, -c.len * 0.5]) for (const m of mine) {
        const x = c.x + f[0] * q, z = c.z + f[1] * q, d = Math.hypot(m[0] - x, m[1] - z), R = 1.75;
        if (d < R && d > 1e-3) { const k = (R - d) / d; b.x += (m[0] - x) * k; b.z += (m[1] - z) * k; const rel = Math.hypot(Math.sin(b.h) * b.v - f[0] * c.v, Math.cos(b.h) * b.v - f[1] * c.v); if (c.cool <= 0 && rel > 1.8) { hit = Math.max(hit, rel); c.cool = 3; } const ahead = (m[0] - c.x) * f[0] + (m[1] - c.z) * f[1] > 0; if (ahead) c.v = 0; else b.v = Math.min(b.v, Math.max(0.5, c.v * 0.8)); }
      }
    });
    return hit;
  }
  render(view: { x: number; z: number; dx: number; dz: number; all?: boolean } | null = null) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), ro = (o: THREE.InstancedMesh) => o.geometry.attributes.iRoll as THREE.InstancedBufferAttribute;
    for (const [k, [a, b, l]] of this.mesh) {
      let n = 0, far = 0;
      for (const c of this.cars) {
        if (c.kind !== k) continue; const dx = view ? c.x - view.x : 0, dz = view ? c.z - view.z : 0, d = Math.hypot(dx, dz);
        if (view && (dx * view.dx + dz * view.dz < (view.all ? -60 : -12) || d > 230)) continue; // خلف الكاميرا أو في الغبار
        m.compose(new THREE.Vector3(c.x, 0.02, c.z), q.setFromAxisAngle(y, c.h), one); if (d > 28) { l.setMatrixAt(far, m); ro(l).setX(far, c.s * c.dir); l.setColorAt(far++, c.color); } else { a.setMatrixAt(n, m); b.setMatrixAt(n, m); ro(a).setX(n, c.s * c.dir); a.setColorAt(n++, c.color); }
      }
      a.count = b.count = n; l.count = far; ro(a).needsUpdate = ro(l).needsUpdate = true; for (const o of [a, b, l]) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
    }
  }
}
