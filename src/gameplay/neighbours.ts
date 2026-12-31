import type { Person } from '../world/people';
import type { World } from '../world/world';
import type { Body } from '../vehicles/physics';

/** ما يتذكره كل جار عنك في هذا المشوار: هل سلّم، وكم هو زعلان من سواقتك. */
interface Memory { met: boolean; sore: number; act: 'walk' | 'greet' | 'startle' | 'look'; t: number; shy: number }
export interface Seen { greeted: number; startled: number }
/**
 * إدراك الجيران: يشوفون أمامهم، ويسمعون القريب والزمور، ويختارون رد الفعل الأعلى حاجة.
 * سواقة هادية قريبة = سلام. مرور سريع ملاصق = وقفة وخطوة للخلف وزعل يتلاشى ببطء.
 */
export class Neighbours {
  private mem = new Map<Person, Memory>();
  constructor(private w: World, private r: () => number) {}
  reset() { this.mem.clear(); for (const k of this.w.walkers) k.pause = 0; }
  update(dt: number, b: Body, horn: boolean): Seen {
    const out: Seen = { greeted: 0, startled: 0 }, v = Math.abs(b.v), fx = Math.sin(b.h), fz = Math.cos(b.h);
    for (const k of this.w.walkers) {
      const p = k.p, dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz); let m = this.mem.get(p);
      if (d > 26) { if (m && m.t > 0) this.end(k, m); continue; }
      if (!m) this.mem.set(p, (m = { met: false, sore: 0, act: 'walk', t: 0, shy: this.r() }));
      m.sore = Math.max(0, m.sore - dt * 0.03);
      if (m.t > 0) { m.t -= dt; k.pause = 0.1; p.stride = 0; const want = Math.atan2(dx, dz), q = Math.atan2(Math.sin(want - p.h), Math.cos(want - p.h)); p.h += q * Math.min(1, dt * 5); if (m.t <= 0) this.end(k, m); continue; }
      if (!p.visible) continue;
      const sees = (dx * Math.sin(p.h) + dz * Math.cos(p.h)) / (d || 1) > -0.35, hears = d < 5 + v * 0.6 || (horn && d < 20); if (!sees && !hears) continue;
      // قرب المرور: المسافة الجانبية بين الشخص وخط سير المركبة
      const side = Math.abs(-dx * fz + dz * fx), ahead = -dx * fx - dz * fz, need = { startle: v > 8 && side < 3.4 && ahead > 0 && ahead < 9 ? (v - 6) * 0.3 : 0, look: horn && d < 13 && m.act === 'walk' ? 0.5 + m.sore : 0, greet: !m.met && v < 6.5 && d < 12 && m.sore < 0.3 ? 0.75 - m.shy * 0.9 : 0 };
      const pick = (Object.keys(need) as (keyof typeof need)[]).reduce((a, c) => (need[c] > need[a] ? c : a)); if (need[pick] <= 0.12) continue;
      m.act = pick; if (pick === 'startle') { m.t = 1.7; m.sore = Math.min(1, m.sore + 0.6); out.startled++; } else if (pick === 'greet') { m.t = 2.3; m.met = true; out.greeted++; if (p.pose === 0) p.pose = 2; } else { m.t = 1.2; m.sore = Math.min(1, m.sore + 0.15); }
    }
    return out;
  }
  private end(k: World['walkers'][number], m: Memory) { k.pause = 0; if (k.p.pose === 2) k.p.pose = 0; k.p.stride = 0.8; m.t = 0; m.act = 'walk'; }
}
