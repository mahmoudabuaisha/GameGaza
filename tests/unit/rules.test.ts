import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PARCELS } from '../../src/data/aid';
import { DIALOGUE } from '../../src/data/dialogue.ar';
import { STOPS } from '../../src/data/strings.ar';
import { above, autoArrange, canLift, condition, crushed, damage, dropLayer, GRID, loadOf, makeItems, place, spoiled } from '../../src/gameplay/cargo';
import { families, wants } from '../../src/gameplay/distribution';
import { score } from '../../src/gameplay/scoring';
import { fresh, migrate } from '../../src/core/save';
import { Path, Roads, type MapData, type P } from '../../src/world/roads';

const cargo = { basket: 6, rice: 3, oil: 3, cans: 3 };
describe('الحمولة', () => {
  it('الترتيب الآلي يحمّل الكل دون سحق الهش ومتوازنًا', () => { const it0 = makeItems(cargo); autoArrange(it0); expect(it0.every((i) => i.placed && i.z < GRID.h)).toBe(true); expect(it0.some((i) => crushed(it0, i))).toBe(false); const l = loadOf(it0); expect(Math.abs(l.side)).toBeLessThan(0.12); expect(l.front).toBeGreaterThan(-0.05); expect(l.cg).toBeLessThan(1.35); });
  it('لا وضع معلّق ولا خارج الشبكة، ولا رفع لصنف تحته غيره', () => { const a = makeItems({ cans: 2, rice: 1 }), [c1, c2, r] = [a[0]!, a[1]!, a[2]!]; expect(place(a, c1, 0, 0)).toBe(true); expect(dropLayer(a, r, 0, 0, false)).toBe(-1); expect(dropLayer(a, r, 0, 4, false)).toBe(-1); expect(place(a, c2, 0, 0)).toBe(true); expect(c2.z).toBe(1); expect(canLift(a, c1)).toBe(false); expect(above(a, c1)).toEqual([c2]); });
  it('الهش تحت الثقيل يتلف أسرع من المرتّب', () => { const run = (bad: boolean) => { const a = makeItems({ oil: 1, cans: 1 }); if (bad) { place(a, a[0]!, 1, 1); place(a, a[1]!, 1, 1); } else { place(a, a[1]!, 1, 1); place(a, a[0]!, 0, 1); } for (let i = 0; i < 4; i++) damage(a, { type: 'bump', force: 0.7 }); return a[0]!.health; }; expect(run(true)).toBeLessThan(run(false) - 0.2); });
  it('السلامة لا تنزل تحت الصفر', () => { const a = makeItems(cargo); autoArrange(a); for (let i = 0; i < 200; i++) damage(a, { type: 'crash', force: 2 }); expect(condition(a)).toBeCloseTo(0); expect(spoiled(a)).toBe(a.length); });
});
describe('النقاط', () => {
  const best = { condition: 1, correct: 12, served: 12, trust: 100, seconds: 200, par: 260, timed: true };
  it('الكامل 100 بثلاث نجوم والأوزان 40/30/20/10', () => { expect(score(best)).toMatchObject({ cargo: 40, accuracy: 30, trust: 20, time: 10, total: 100, stars: 3 }); });
  it('حدود النجوم', () => { expect(score({ ...best, condition: 0.75 }).stars).toBe(3); expect(score({ ...best, condition: 0.7 }).stars).toBe(2); expect(score({ ...best, condition: 0, correct: 4 }).stars).toBe(0); expect(score({ ...best, condition: 0.4, correct: 6 }).stars).toBe(1); });
  it('الوضع الهادئ لا يعاقب على الوقت', () => { expect(score({ ...best, seconds: 9999, timed: false }).time).toBe(10); expect(score({ ...best, seconds: 9999 }).time).toBe(0); });
});
describe('الحفظ', () => {
  it('يرحّل الإصدار 1 وينظّف التالف', () => { const s = migrate({ version: 1, score: 40, stars: { 'rimal-1': 2, x: 'bad' }, settings: { music: false, difficulty: 'nope' } }); expect(s).toMatchObject({ version: 2, points: 40, stars: { 'rimal-1': { stars: 2, best: 0 } }, settings: { music: false, difficulty: 'normal' } }); expect(s.stars.x).toBeUndefined(); });
  it('أي مدخل غريب يعطي حفظًا جديدًا', () => { for (const v of [null, 5, 'x', [], { points: -3, stars: [] }]) expect(migrate(v)).toEqual(fresh()); });
  it('الترحيل ثابت', () => { const a = migrate({ points: 9, stars: { a: { stars: 3, best: 95 } } }); expect(migrate(JSON.parse(JSON.stringify(a)))).toEqual(a); });
});
describe('العائلات', () => {
  it('لكل بطاقة طرد واحد صحيح، والأولوية أول الدور', () => { for (let s = 0; s < 40; s++) { const f = families(s, s % 3, 6); expect(f).toHaveLength(6); expect(new Set(f.map((q) => q.want)).size).toBe(4); let seen = false; for (const q of f) { expect(q.want in PARCELS).toBe(true); expect(wants(q)).toBe(q.want); expect(q.size).toBeGreaterThan(1); if (!q.priority) seen = true; else expect(seen).toBe(false); } expect(new Set(f.map((q) => q.name)).size).toBe(6); } });
});
describe('بيانات المراحل', () => {
  const dir = 'src/data/levels/';
  for (const f of readdirSync(dir)) it(`${f}: مسار ممكن ونقاط قابلة للوصول`, () => {
    const L = JSON.parse(readFileSync(dir + f, 'utf8')); const roads = new Roads(JSON.parse(readFileSync(`src/data/maps/${L.map}.json`, 'utf8')) as MapData);
    expect(L.stops.length).toBeGreaterThan(0); expect(L.stops.reduce((s: number, q: { families: number }) => s + q.families, 0)).toBe(L.families);
    const cells = L.cargo.basket + L.cargo.rice * 2 + L.cargo.oil + L.cargo.cans; expect(cells).toBeLessThanOrEqual(GRID.w * GRID.l * GRID.h);
    let from: P = L.depot; for (const s of L.stops) {
      expect(s.nameKey in STOPS).toBe(true); const n = roads.nearest(s.at[0], s.at[1], true)!; expect(n.d).toBeLessThan(6);
      const r = roads.route(from, s.at); expect(r.length).toBeGreaterThan(1); const p = new Path(r); expect(p.length).toBeGreaterThan(80); expect(p.length).toBeLessThan(2500);
      for (let d = 0; d < p.length; d += 5) { const q = p.at(d); expect(roads.push(q.x, q.z)).toBeNull(); }
      from = s.at;
    }
  });
  for (const f of readdirSync(dir)) it(`${f}: لا التفاف عند المحطات، والخط يمتد بعد آخر محطة`, () => {
    const L = JSON.parse(readFileSync(dir + f, 'utf8')); const roads = new Roads(JSON.parse(readFileSync(`src/data/maps/${L.map}.json`, 'utf8')) as MapData);
    const legs: P[] = []; let from: P = L.depot; for (const s of L.stops) { const u = legs[legs.length - 2], v = legs[legs.length - 1]; legs.push(...roads.route(from, s.at, u && v ? [v[0] - u[0], v[1] - u[1]] : undefined).slice(legs.length ? 1 : 0)); from = s.at; }
    const n = legs.length, a = legs[n - 2]!, b = legs[n - 1]!, tail = roads.runout(b, [b[0] - a[0], b[1] - a[1]], 120); expect(new Path(tail).length).toBeGreaterThan(80);
    const all = new Path([...legs, ...tail.slice(1)]); for (let d = 6; d < all.length - 6; d += 3) { const p = all.at(d - 5), q = all.at(d + 5); expect(p.dx * q.dx + p.dz * q.dz).toBeGreaterThan(-0.2); }
  });
});
describe('الحوار', () => { it('80 جملة على الأقل، قصيرة ودون تكرار', () => { const all = Object.values(DIALOGUE).flat(); expect(all.length).toBeGreaterThanOrEqual(80); expect(new Set(all).size).toBe(all.length); for (const s of all) expect(s.length).toBeLessThan(75); }); });
