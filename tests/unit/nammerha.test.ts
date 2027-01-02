import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STREETS, streetLevel } from '../../src/build/lines';
import { AGAIN, allDone, buy, canBuy, cargoOf, FIRM_IDS, fresh, here, hire, JOB_IDS, JOBS, open, overall, parse, PARTNER, progress, rank, repair, repairCost, SCOOPS, scoopInto, settle, streetOpen, TOUCH_IDS, TOUCHES, type Hara } from '../../src/build/rules';
import { jobText, QUIRK_LINES, TEXT } from '../../src/build/text';
import { ITEMS } from '../../src/data/aid';
import { LINE_IDS, type LineId } from '../../src/data/lines';
import { autoArrange, crushed, GRID, makeItems } from '../../src/gameplay/cargo';
import { Roads, type MapData } from '../../src/world/roads';

const arranged = (j: 'house' | 'plot' | 'odd', l: LineId = 'rimal') => { const i = makeItems(cargoOf(l, j)); autoArrange(i); return i; };
const scoops = (n: number) => { const i = makeItems({ rubble: n }); while (scoopInto(i, 2)); return i; };
const finish = (h: Hara) => { settle(h, 'rubble', scoops(SCOOPS), 50); for (const j of ['house', 'plot', 'odd'] as const) settle(h, j, arranged(j, h.cur), 50); };
describe('نعمّرها', () => {
  it('الركام أولًا، ثم يختار اللاعب', () => {
    const h = fresh(), s = here(h); expect(JOB_IDS.map((j) => open(h, j))).toEqual([true, false, false, false]);
    settle(h, 'rubble', scoops(6), 100); expect([s.left, s.done.rubble, h.money]).toEqual([4, false, 210]);
    settle(h, 'rubble', scoops(4), 50); expect([s.left, s.done.rubble, h.money]).toEqual([0, true, 330]); expect(JOB_IDS.map((j) => open(h, j))).toEqual([false, true, true, true]);
  });
  it('الجرّافة تملأ المقطورة ولا تتجاوزها', () => { const all = scoops(GRID.w * GRID.l * GRID.h + 3); expect(all.filter((i) => i.placed).length).toBe(GRID.w * GRID.l * GRID.h); });
  it.each(LINE_IDS)('حمولات %s تتسع ولا ينكسر فيها شيء من الترتيب الآلي', (l) => { for (const j of ['house', 'plot', 'odd'] as const) { const i = arranged(j, l); expect(i.every((x) => x.placed), j).toBe(true); expect(i.filter((x) => crushed(i, x)).map((x) => x.kind), j).toEqual([]); expect(i.reduce((a, x) => a + ITEMS[x.kind].kg, 0), j).toBeLessThan(620); } expect(cargoOf(l, 'house').glass).toBe(4); expect(cargoOf(l, 'plot').sapling).toBe(3); expect(cargoOf(l, 'odd')[STREETS[l].odd.item]).toBeGreaterThan(0); });
  it('المكسور يظهر في البناء ويُصلَّح، والورشة تصلّحه قبل', () => {
    const h = fresh(); settle(h, 'rubble', scoops(SCOOPS), 100); const i = arranged('house'); i.filter((x) => x.kind === 'glass').slice(0, 2).forEach((x) => { x.health = 0.1; });
    const b = settle(h, 'house', i, 100), s = here(h); expect(s.done.house).toBe(true); expect(s.windows.filter((w) => !w)).toHaveLength(2); expect(b.broken).toEqual([{ kind: 'glass', n: 2 }]); expect(b.pay).toBeLessThan(JOBS.house.pay);
    const was = h.money, c = repairCost(s); expect(repair(h)).toBe(true); expect(h.money).toBe(was - c); expect(s.windows.every(Boolean)).toBe(true); expect(repair(h)).toBe(false);
    h.firm.push('workshop'); const p = arranged('plot'); p.forEach((x) => { x.health = 0; }); expect(settle(h, 'plot', p, 100).mended).toBe(true); expect(s.trees.every(Boolean)).toBe(true);
  });
  it('اللعب العادي يكفي ثمن لمسات الشارع، والشاشة لا تشتري ما لا تملك ثمنه', () => {
    const h = fresh(), s = here(h); expect(TOUCH_IDS.some((t) => canBuy(h, t))).toBe(false); finish(h); expect(allDone(s)).toBe(true);
    for (const t of TOUCH_IDS) expect(buy(h, t)).toBe(true); expect(progress(s)).toBe(100); expect(h.money).toBeGreaterThanOrEqual(0); expect(buy(h, 'lights')).toBe(false); expect(Object.values(TOUCHES).every((v) => v > 0)).toBe(true);
  });
  it('الشوارع تُفتح بالدور، والشركة تكبر وتكفيها الأرباح كلها', () => {
    const h = fresh(); expect(LINE_IDS.filter((l) => streetOpen(h, l))).toEqual(['rimal']); expect(rank(h)).toBe(0);
    for (const l of LINE_IDS) { expect(streetOpen(h, l), l).toBe(true); h.cur = l; finish(h); for (const t of TOUCH_IDS) expect(buy(h, t)).toBe(true); for (const f of FIRM_IDS) hire(h, f); }
    expect(h.firm).toHaveLength(FIRM_IDS.length); expect(overall(h)).toBe(100); expect(rank(h)).toBe(4); expect(h.money).toBeGreaterThanOrEqual(0);
  });
  it('المشوار الغريب يتكرر بنصف الأجرة، والفان يشيل معك', () => {
    const h = fresh(); h.firm.push('partner'); const b = settle(h, 'rubble', scoops(4), 50); expect([b.mate, here(h).left]).toEqual([PARTNER, SCOOPS - 4 - PARTNER]); settle(h, 'rubble', scoops(3), 50); expect(here(h).done.rubble).toBe(true);
    expect(settle(h, 'odd', arranged('odd'), 50).pay).toBe(JOBS.odd.pay); expect(open(h, 'odd')).toBe(true); expect(settle(h, 'odd', arranged('odd'), 50).pay).toBe(AGAIN);
  });
  it('حفظ خربان أو ملعوب فيه لا يكسر اللعبة', () => {
    for (const r of [null, '', '{', '[]', 'null', '5', '{"v":9}', '{"v":2,"st":5,"cur":"mars","firm":["bomb"],"money":-4}', '{"v":2,"cur":"mawasi","st":{"rimal":[1],"shati":{"left":-4,"done":3,"windows":7,"touches":["bomb"],"awning":99}}}']) { const h = parse(r); expect(h.money).toBe(0); expect(h.cur).toBe('rimal'); expect(h.firm).toEqual([]); for (const l of LINE_IDS) { const s = h.st[l]; expect(s.touches).toEqual([]); expect(s.left).toBeGreaterThan(0); expect(s.awning).toBeLessThan(4); } expect(overall(h)).toBeGreaterThanOrEqual(0); }
    const h = fresh(); settle(h, 'rubble', scoops(SCOOPS), 100); settle(h, 'plot', arranged('plot'), 100); h.cur = 'shati'; settle(h, 'rubble', scoops(3), 100); expect(parse(JSON.stringify(h))).toEqual(h);
  });
  it('حفظ التجربة الأولى يصير شارع الرمال، وشاحنته للشركة', () => {
    const h = parse(JSON.stringify({ v: 1, money: 77, left: 0, done: { rubble: true, bakery: true, play: true }, windows: [true, false, true, true], trees: [true, true, false], awning: 2, touches: ['lights', 'truck'], evening: true, party: true, trips: 5, kg: 2000, before: 'data:image/jpeg;base64,AA' })), s = h.st.rimal;
    expect([h.money, h.trips, h.kg, h.cur, h.firm]).toEqual([77, 5, 2000, 'rimal', ['truck']]); expect(s.done).toEqual({ rubble: true, house: true, plot: true, odd: false }); expect(s.windows).toEqual([true, false, true, true]); expect(s.trees).toEqual([true, true, false]); expect([s.awning, s.touches, s.evening, s.before.length]).toEqual([2, ['lights'], true, 25]); expect(streetOpen(h, 'shati')).toBe(true);
  });
  it.each(LINE_IDS)('شارع %s: طريق سليم وقطع متجاورة وكلام كامل', (l) => {
    const map = JSON.parse(readFileSync(`src/data/maps/${l}.json`, 'utf8')) as MapData, v = streetLevel(l, ['a', 'b', 'c'], false), roads = new Roads(map), { path, stopS: s, trip } = roads.trip(v.depot as [number, number], v.stops.map((q) => q.at as [number, number]));
    expect(s[1]! - s[0]!).toBeGreaterThan(28); expect(s[1]! - s[0]!).toBeLessThan(42); expect(s[0]!).toBeGreaterThan(150); expect(s[2]! - s[1]!).toBeGreaterThan(100); expect(path.length - trip).toBeGreaterThan(30);
    for (const [i, q] of v.stops.entries()) { expect(path.project(q.at[0]!, q.at[1]!, s[i]).d).toBeLessThan(4); expect(v.lots![i]).toBeDefined(); expect(Math.hypot(q.at[0]! - v.landmark.at[0]!, q.at[1]! - v.landmark.at[1]!)).toBeGreaterThan(v.landmark.radius); }
    for (const j of JOB_IDS) { const T = jobText(l, j); for (const k of [T.name, T.who, T.say, T.where, T.tip]) expect(k.length).toBeGreaterThan(3); } expect(TEXT[l].odd.sad).not.toBe(TEXT[l].odd.end); expect(QUIRK_LINES[STREETS[l].odd.quirk].length).toBeGreaterThan(0); expect(streetLevel(l, [], true).timeOfDay).toBe('night');
  });
});
