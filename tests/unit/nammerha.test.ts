import { describe, expect, it } from 'vitest';
import hara from '../../src/build/hara.json';
import { allDone, buy, canBuy, fresh, JOB_IDS, JOBS, open, parse, progress, repair, repairCost, SCOOPS, scoopInto, settle, TOUCH_IDS, TOUCHES } from '../../src/build/rules';
import { autoArrange, crushed, GRID, makeItems, type Item } from '../../src/gameplay/cargo';

const arranged = (j: 'bakery' | 'play') => { const i = makeItems(JOBS[j].cargo); autoArrange(i); return i; };
const scoops = (n: number) => { const i = makeItems({ rubble: n }); while (scoopInto(i, 2)); return i; };
describe('نعمّرها', () => {
  it('الركام أولًا، ثم يختار اللاعب', () => {
    const h = fresh(); expect([open(h, 'rubble'), open(h, 'bakery'), open(h, 'play')]).toEqual([true, false, false]);
    settle(h, 'rubble', scoops(6), 100); expect([h.left, h.done.rubble, h.money]).toEqual([4, false, 210]);
    settle(h, 'rubble', scoops(4), 50); expect([h.left, h.done.rubble, h.money]).toEqual([0, true, 330]); expect([open(h, 'rubble'), open(h, 'bakery'), open(h, 'play')]).toEqual([false, true, true]);
  });
  it('الجرّافة تملأ المقطورة ولا تتجاوزها', () => { const all = scoops(GRID.w * GRID.l * GRID.h + 3); expect(all.filter((i) => i.placed).length).toBe(GRID.w * GRID.l * GRID.h); });
  it.each(['bakery', 'play'] as const)('حمولة %s تتسع ولا ينكسر فيها شيء من الترتيب الآلي', (j) => { const i = arranged(j); expect(i.every((x) => x.placed)).toBe(true); expect(i.some((x: Item) => crushed(i, x))).toBe(false); });
  it('المكسور يظهر في البناء ويُصلَّح', () => {
    const h = fresh(); settle(h, 'rubble', scoops(SCOOPS), 100); const i = arranged('bakery'); i.filter((x) => x.kind === 'glass').slice(0, 2).forEach((x) => { x.health = 0.1; });
    const b = settle(h, 'bakery', i, 100); expect(h.done.bakery).toBe(true); expect(h.windows.filter((w) => !w)).toHaveLength(2); expect(b.broken).toEqual([{ kind: 'glass', n: 2 }]); expect(b.pay).toBeLessThan(JOBS.bakery.pay);
    const was = h.money, c = repairCost(h); expect(repair(h)).toBe(true); expect(h.money).toBe(was - c); expect(h.windows.every(Boolean)).toBe(true); expect(repair(h)).toBe(false);
  });
  it('اللعب العادي يكفي ثمن لمسات الشارع، والشاشة لا تشتري ما لا تملك ثمنه', () => {
    const h = fresh(); expect(TOUCH_IDS.some((t) => canBuy(h, t))).toBe(false); settle(h, 'rubble', scoops(SCOOPS), 50); settle(h, 'bakery', arranged('bakery'), 50); settle(h, 'play', arranged('play'), 50); expect(allDone(h)).toBe(true);
    for (const t of TOUCH_IDS.filter((x) => x !== 'truck')) expect(buy(h, t)).toBe(true); expect(progress(h)).toBe(100); expect(h.money).toBeGreaterThanOrEqual(0); expect(buy(h, 'lights')).toBe(false); expect(Object.values(TOUCHES).every((v) => v > 0)).toBe(true);
  });
  it('حفظ خربان أو ملعوب فيه لا يكسر اللعبة', () => {
    for (const r of [null, '', '{', '[]', 'null', '5', '{"v":9}', '{"v":1,"money":"x","left":-4,"done":3,"windows":7,"touches":["bomb"],"awning":99}']) { const h = parse(r); expect(h.money).toBe(0); expect(h.touches).toEqual([]); expect(h.left).toBeGreaterThan(0); expect(h.awning).toBeLessThan(4); expect(progress(h)).toBeGreaterThanOrEqual(0); }
    const h = fresh(); settle(h, 'rubble', scoops(SCOOPS), 100); settle(h, 'play', arranged('play'), 100); expect(parse(JSON.stringify(h))).toEqual(h);
  });
  it('لكل طلبية محطتها وأرضها', () => { for (const j of JOB_IDS) { expect(hara.stops[JOBS[j].leg]).toBeDefined(); expect(hara.lots[JOBS[j].leg]).toBeDefined(); } });
});
