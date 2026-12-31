import { describe, expect, it } from 'vitest';
import { wrap } from '../../src/core/math';
import { tankLoad } from '../../src/gameplay/cargo';
import { TRAILERS, VEHICLES, type TrailerId, type VehicleId } from '../../src/data/vehicles';
import { hitchPoint, hitPotholes, newBody, stepBody, trailerAxle, type Body, type DriveInput } from '../../src/vehicles/physics';
const V = VEHICLES.pickup, T = TRAILERS.open, load = { mass: 400, front: 0.2, side: 0, cg: 1 };
const open = { push: () => null, soft: () => 0 };
const go = (b: Body, sec: number, i: Partial<DriveInput>, w: Parameters<typeof stepBody>[5] = open) => { for (let k = 0; k < sec * 60; k++) stepBody(b, V, T, load, { steer: 0, gas: 0, brake: 0, reverse: 0, ...i }, w); return b; };
describe('فيزياء المركبة والمقطورة', () => {
  it('تتسارع حتى سرعة معقولة ثم تفرمل حتى الوقوف', () => {
    const b = go(newBody(0, 0, 0), 14, { gas: 1 }); expect(b.v).toBeGreaterThan(10); expect(b.v).toBeLessThan(V.maxSpeed * 1.16); expect(b.z).toBeGreaterThan(60); expect(Math.abs(b.x)).toBeLessThan(0.01);
    go(b, 4, { brake: 1 }); expect(b.v).toBe(0);
  });
  it('المقطورة تتبع المركبة في الانعطاف وتقطع الزاوية من الداخل', () => {
    const b = go(go(newBody(0, 0, 0), 3, { gas: 0.5 }), 2.5, { gas: 0.25, steer: 1 });
    expect(b.h).toBeGreaterThan(0.3); const phi = wrap(b.h - b.th); expect(phi).toBeGreaterThan(0.05); expect(phi).toBeLessThan(T.maxAngle);
  });
  it('الرجوع: مقود يسار يدفع مؤخرة المقطورة يمينًا، والاستقامة غير مستقرة', () => {
    const b = go(newBody(0, 0, 0), 1.6, { reverse: 1, steer: 1 }); expect(b.v).toBeLessThan(0);
    expect(b.h).toBeLessThan(0); // مقدمة المركبة يمينًا
    expect(b.th).toBeGreaterThan(b.h); // زاوية المفصل تكبر عكس اتجاه المركبة
    const a0 = Math.abs(wrap(b.h - b.th)); go(b, 1.2, { reverse: 1 }); expect(Math.abs(wrap(b.h - b.th))).toBeGreaterThan(a0);
  });
  it('الانثناء محدود، والتقدّم يفكّه', () => {
    const b = go(newBody(0, 0, 0), 12, { reverse: 1, steer: 1 }); expect(Math.abs(wrap(b.h - b.th))).toBeLessThanOrEqual(T.maxAngle + 1e-9); expect(Math.abs(b.v)).toBeLessThan(0.6);
    go(b, 6, { gas: 0.6 }); expect(Math.abs(wrap(b.h - b.th))).toBeLessThan(0.15);
  });
  it('لا NaN ولا انفصال للمفصل تحت مدخلات عشوائية وجدران وحفر', () => {
    let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const walls = { push: (x: number): [number, number] | null => (x > 6 ? [6 - x, 0] : x < -6 ? [-6 - x, 0] : null), soft: () => r() }, b = newBody(0, 0, 0.3), holes = Array.from({ length: 40 }, (_, i) => ({ x: r() * 10 - 5, z: i * 6 - 60, r: 0.8, depth: 1.4 }));
    for (let k = 0; k < 20000; k++) {
      const c = Math.floor(k / 45); s = k % 45 ? s : c * 7919 + 13; const inp = { steer: ((c * 37) % 21) / 10 - 1, gas: c % 3 ? 1 : 0, brake: c % 7 === 0 ? 1 : 0, reverse: c % 5 === 0 ? 1 : 0 };
      stepBody(b, V, T, load, inp, walls); hitPotholes(b, V, T, holes); if (Math.abs(b.z) > 80) b.z = 0;
      for (const v of Object.values(b)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
      const h = hitchPoint(b, V), a = trailerAxle(b, V, T); expect(Math.hypot(h[0] - a[0], h[1] - a[1])).toBeCloseTo(T.length, 6); expect(Math.abs(wrap(b.h - b.th))).toBeLessThanOrEqual(T.maxAngle + 1e-6);
      expect(Math.abs(b.x)).toBeLessThan(9);
    }
  });
  for (const v of Object.keys(VEHICLES) as VehicleId[]) it(`${v}: يقود كل مقطورة دون NaN ولا اختراق للمفصل، ويلف ويرجع`, () => {
    for (const t of Object.keys(TRAILERS) as TrailerId[]) {
      const VV = VEHICLES[v], TT = TRAILERS[t], L = t === 'tank' ? tankLoad(0.6) : load, b = newBody(0, 0, 0);
      for (let k = 0; k < 2400; k++) {
        const c = Math.floor(k / 60); stepBody(b, VV, TT, L, { steer: ((c * 37) % 21) / 10 - 1, gas: c % 3 ? 1 : 0, brake: c % 7 === 0 ? 1 : 0, reverse: c % 5 === 0 ? 1 : 0 }, open);
        for (const n of Object.values(b)) if (typeof n === 'number' && !Number.isFinite(n)) throw new Error(`${v}/${t} NaN`);
        if (Math.abs(wrap(b.h - b.th)) > TT.maxAngle + 1e-6) throw new Error(`${v}/${t} انثناء`);
      }
      const f = newBody(0, 0, 0); for (let k = 0; k < 900; k++) stepBody(f, VV, TT, L, { steer: 0, gas: 1, brake: 0, reverse: 0 }, open); expect(f.v).toBeGreaterThan(2.5); expect(f.v).toBeLessThanOrEqual(VV.maxSpeed * 1.16);
    }
  });
  it('ماء الخزان النص مليان يتحرك باللفّ ويزيد الميلان', () => {
    const run = (fill: number) => { const b = newBody(0, 0, 0); let m = 0; for (let k = 0; k < 700; k++) { stepBody(b, V, TRAILERS.tank, tankLoad(fill), { steer: k > 300 ? (k % 160 < 80 ? 0.6 : -0.6) : 0, gas: 0.7, brake: 0, reverse: 0 }, open); m = Math.max(m, Math.abs(b.slosh)); } return m; };
    expect(run(0.6)).toBeGreaterThan(0.2); expect(run(0.6)).toBeGreaterThan(run(1) * 1.5);
  });
  it('الوزن العالي والمايل يزيد خطر الانقلاب', () => {
    const run = (l: typeof load) => { const b = newBody(0, 0, 0); let m = 0; for (let k = 0; k < 600; k++) { stepBody(b, V, T, l, { steer: k > 300 ? 1 : 0, gas: 1, brake: 0, reverse: 0 }, open); m = Math.max(m, b.tip); } return m; };
    const low = run({ mass: 400, front: 0.2, side: 0, cg: 0.95 }); expect(run({ mass: 400, front: 0.2, side: 0, cg: 1.5 })).toBeGreaterThan(low * 1.3); expect(run({ mass: 400, front: 0.2, side: -0.6, cg: 0.95 })).toBeGreaterThan(low);
  });
});
