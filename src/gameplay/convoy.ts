import * as THREE from 'three';
import { BALANCE } from '../config/balance';
import { BRAND } from '../config/brand';
import { clamp, damp } from '../core/math';
import { dusty } from '../vehicles/autobody';
import { trafficModel } from '../vehicles/street';
import { local, type Body } from '../vehicles/physics';
import { label } from '../world/textures';
import { FONT, type World } from '../world/world';

/** المركبة الثانية في القافلة: ليان تسوق فان المؤسسة قدّام اللاعب، تمهله إذا تأخر، وتوقف بعد المحطة. */
export class Convoy {
  group = new THREE.Group(); x = 0; z = 0; h = 0; s = 0; v = 0; gap = 0; private cool = 0; private blink = 0; private lights: THREE.Mesh;
  constructor(private w: World, shadows: boolean) {
    const m = trafficModel('van'), body = new THREE.Mesh(m.body, dusty(new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xf3f5f0, roughness: 0.4, metalness: 0.1 }))), glass = new THREE.Mesh(m.glass, new THREE.MeshStandardMaterial({ color: 0x27343a, roughness: 0.1, metalness: 0.4 })); body.castShadow = shadows; body.receiveShadow = true;
    const t = label([{ text: BRAND.sign, size: 150 }, { text: 'وصلت المعونة', size: 58 }], 640, 300, BRAND.colorCss, FONT), sm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), sign = (W: number, H: number, x: number, y: number, z: number, ry: number) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(W, H), sm); q.position.set(x, y, z); q.rotation.y = ry; this.group.add(q); };
    sign(1.45, 0.68, 0, 1.38, -2.225, Math.PI); for (const s of [1, -1]) sign(1.5, 0.5, s * 0.903, 0.86, -0.6, s * Math.PI / 2);
    this.lights = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 0.05), new THREE.MeshBasicMaterial({ color: 0xffa42e, transparent: true })); this.lights.position.set(0, 1.95, -2.1); this.group.add(body, glass, this.lights);
  }
  reset(s: number) { this.s = s; this.v = 0; this.place(1); }
  private place(dt: number) {
    const p = this.w.lane(this.s); this.x = p.x; this.z = p.z; const d = Math.atan2(Math.sin(p.h - this.h), Math.cos(p.h - this.h)); this.h += dt >= 1 ? d : clamp(d, -1.8 * dt, 1.8 * dt);
    this.group.position.set(this.x, 0.02, this.z); this.group.rotation.y = this.h;
  }
  /** goal موضع المحطة الحالية على الخط. يرجع سرعة الاصطدام إن حدث. */
  update(dt: number, b: Body, me: number, goal: number, nose: number): number {
    const end = Math.min(this.w.path.length - 6, goal + 17), G = BALANCE.convoy; this.gap = this.s - me; this.cool = Math.max(0, this.cool - dt);
    let go = clamp(Math.abs(b.v) + (G.gap - this.gap) * 0.35, 0, G.max); if (this.gap < 13) go = Math.max(go, 5); if (this.gap > G.gap * 1.7) go = 0;
    go = Math.min(go, Math.max(0, (end - this.s) * 0.6)); const f = [Math.sin(this.h), Math.cos(this.h)] as const;
    for (const p of this.w.crowd.people) { const dx = p.x - this.x, dz = p.z - this.z; if (Math.abs(dx) > 12 || Math.abs(dz) > 12) continue; const u = dx * f[0] + dz * f[1]; if (u > 0 && u < 10 && Math.abs(dx * f[1] - dz * f[0]) < 1.4) go = Math.min(go, Math.max(0, (u - 4.4) * 0.8)); }
    this.v = damp(this.v, go, go < this.v ? 4 : 1, dt); if (go < 0.1 && this.v < 0.15) this.v = 0; this.s = Math.min(end, this.s + this.v * dt); this.place(dt);
    this.blink += dt; (this.lights.material as THREE.MeshBasicMaterial).opacity = this.v < 0.5 || go < this.v - 0.6 ? (Math.sin(this.blink * 9) > 0 ? 1 : 0.2) : 0.35;
    let hit = 0; for (const q of [1.3, -1.3]) for (const m of [local(b.x, b.z, b.h, nose - 0.9, 0), local(b.x, b.z, b.h, 0.8, 0)]) {
      const x = this.x + f[0] * q, z = this.z + f[1] * q, d = Math.hypot(m[0] - x, m[1] - z); if (d >= 1.8 || d < 1e-3) continue; const k = (1.8 - d) / d; b.x += (m[0] - x) * k; b.z += (m[1] - z) * k; const rel = Math.abs(b.v - this.v); if (rel > 1.8 && this.cool <= 0) { hit = Math.max(hit, rel); this.cool = 3; } b.v = Math.min(b.v, Math.max(0.4, this.v * 0.8));
    }
    return hit;
  }
}
