import { DIARY } from '../../src/data/diary';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AID, ITEMS, type AidType, type ItemKind } from '../../src/data/aid';
import { DIALOGUE } from '../../src/data/dialogue.ar';
import { LINE_IDS } from '../../src/data/lines';
import { MISSION_IDS, MISSIONS, STOPS, type MissionId } from '../../src/data/strings.ar';
import { care, crewPace, fits, TRAILERS, tuned, UPGRADES, VEHICLES, type TrailerId } from '../../src/data/vehicles';
import { HARD, bestTrailer, buy, fairPar, lineOpen, lineStars, nextMission, priceOf, trailerOptions, unlocked } from '../../src/gameplay/progress';
import { above, autoArrange, BARE, canLift, chill, condition, crushed, damage, dropLayer, GRID, loadOf, makeItems, place, soak, spoiled, tankLoad } from '../../src/gameplay/cargo';
import { families, wants } from '../../src/gameplay/distribution';
import { score } from '../../src/gameplay/scoring';
import { exportSave, fresh, importSave, migrate } from '../../src/core/save';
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
  it('يرحّل الإصدار 1 وينظّف التالف', () => { const s = migrate({ version: 1, score: 40, stars: { 'rimal-1': 2, x: 'bad' }, settings: { music: false, difficulty: 'nope' } }); expect(s).toMatchObject({ version: 3, points: 40, owned: { vehicles: ['pickup'], trailers: ['open'] }, stars: { 'rimal-1': { stars: 2, best: 0 } }, settings: { music: false, difficulty: 'normal' } }); expect(s.stars.x).toBeUndefined(); });
  it('أي مدخل غريب يعطي حفظًا جديدًا', () => { for (const v of [null, 5, 'x', [], { points: -3, stars: [] }]) expect(migrate(v)).toEqual(fresh()); });
  it('الترحيل ثابت', () => { const a = migrate({ points: 9, stars: { a: { stars: 3, best: 95 } } }); expect(migrate(JSON.parse(JSON.stringify(a)))).toEqual(a); });
});
describe('أثر كل معونة', () => {
  const all = (k: ItemKind, n: number) => { const a = makeItems({ [k]: n }); autoArrange(a); return a; }, none = fresh().upgrades, with_ = (t: TrailerId, u = none) => care(VEHICLES.pickup, TRAILERS[t], u);
  it('الطحين يتلف بالماء والشادر يحميه', () => { const a = all('flour', 6), b = all('flour', 6); for (let i = 0; i < 3; i++) { soak(a, 1, with_('open')); soak(b, 1, with_('tarp')); } expect(condition(a)).toBeLessThan(condition(b) - 0.2); const c = all('cans', 6); soak(c, 1, with_('open')); expect(condition(c)).toBeGreaterThan(condition(a)); });
  it('الوجبات تبرد، والعزل يبطئ ذلك', () => { const a = all('pot', 4); chill(a, 90, 60); expect(condition(a)).toBe(1); chill(a, 40, 20); expect(condition(a)).toBeCloseTo(0.8); expect(with_('insulated').cool).toBeLessThan(with_('open').cool * 0.4); expect(with_('open', { ...none, insulation: 3 }).cool).toBeLessThan(0.5); });
  it('الخضار العالية تتطاير أكثر من دون قفص', () => { const run = (t: TrailerId) => { const a = all('veg', 14); for (let i = 0; i < 6; i++) damage(a, { type: 'bump', force: 0.6 }, with_(t)); return condition(a); }; expect(run('cage')).toBeGreaterThan(run('open') + 0.05); });
  it('الخبز ينهرس تحت الثقيل', () => { const a = makeItems({ bread: 1, cans: 1 }); place(a, a[0]!, 1, 1); place(a, a[1]!, 1, 1); expect(crushed(a, a[0]!)).toBe(true); });
  it('الخزان النص مليان يترجرج أكثر من المليان', () => { expect(tankLoad(0.6).fluid!).toBeGreaterThan(tankLoad(1).fluid! + 0.2); expect(tankLoad(1).mass).toBeGreaterThan(tankLoad(0.6).mass); });
  it('العناية الافتراضية لا تغيّر شيئًا، والترقيات تحسّن فقط', () => { expect(BARE).toMatchObject({ bump: 1, wet: 1, fall: 1, cool: 1 }); const u = { brakes: 3, tyres: 3, tarp: 3, insulation: 3, crew: 3 }, v = tuned(VEHICLES.pickup, u); expect(v.brake).toBeGreaterThan(VEHICLES.pickup.brake); expect(v.grip).toBeGreaterThan(VEHICLES.pickup.grip); expect(crewPace(VEHICLES.van, u)).toBeLessThan(crewPace(VEHICLES.pickup, none)); expect(crewPace(VEHICLES.van, u)).toBeGreaterThan(0.3); for (const k of ['bump', 'wet', 'fall', 'cool'] as const) expect(with_('open', u)[k]).toBeLessThan(1); });
  it('لكل نوع مقطورة مناسبة، والماء للخزان فقط', () => { for (const a of Object.keys(AID) as AidType[]) { expect((Object.keys(TRAILERS) as TrailerId[]).some((t) => TRAILERS[t].best.includes(a) && fits(t, a))).toBe(true); expect(fits('tank', a)).toBe(a === 'water'); } });
});
describe('التقدّم والكراج', () => {
  it('الشراء يخصم مرة واحدة ولا يسمح بالدين', () => { const s = fresh(); s.points = 200; expect(buy({ type: 'vehicle', id: 'reefer' }, s)).toBe(false); expect(s.points).toBe(200); expect(buy({ type: 'vehicle', id: 'tuktuk' }, s)).toBe(true); expect(s).toMatchObject({ points: 20, pick: { vehicle: 'tuktuk' } }); expect(priceOf({ type: 'vehicle', id: 'tuktuk' }, s)).toBeNull(); expect(buy({ type: 'vehicle', id: 'tuktuk' }, s)).toBe(false); expect(s.points).toBe(20); });
  it('الترقية ثلاث درجات وتقف', () => { const s = fresh(); s.points = 9999; for (let i = 0; i < 3; i++) expect(buy({ type: 'upgrade', id: 'brakes' }, s)).toBe(true); expect(buy({ type: 'upgrade', id: 'brakes' }, s)).toBe(false); expect(s.upgrades.brakes).toBe(3); expect(Object.keys(UPGRADES)).toHaveLength(5); });
  it('المهمات تُفتح بالترتيب', () => { const s = fresh(); expect(MISSION_IDS.filter((m) => unlocked(m, s))).toEqual(['rimal-1']); expect(nextMission(s)).toBe('rimal-1'); s.stars['rimal-1'] = { stars: 1, best: 50 }; expect(unlocked('rimal-2', s)).toBe(true); expect(unlocked('rimal-3', s)).toBe(false); expect(unlocked('quick-gift', s)).toBe(true); expect(nextMission(s)).toBe('rimal-2'); });
  it('الخط التالي يُفتح بأربع نجوم من تسع، والسريعة بعد أول توصيلة بخطها', () => {
    const s = fresh(); s.stars['rimal-1'] = { stars: 1, best: 55 }; s.stars['rimal-2'] = { stars: 2, best: 75 }; expect(unlocked('rimal-3', s)).toBe(true); expect(lineOpen('shati', s)).toBe(false); expect(unlocked('shati-1', s)).toBe(false);
    s.stars['rimal-1'].stars = 2; expect(lineStars('rimal', s)).toBe(4); expect(unlocked('shati-1', s)).toBe(true); expect(unlocked('shati-2', s)).toBe(false); expect(unlocked('quick-gift', s)).toBe(true); expect(unlocked('quick-bread', s)).toBe(false); expect(lineOpen('mawasi', s)).toBe(false);
  });
  it('المقطورة المعارة متاحة دائمًا دون امتلاكها', () => { const s = fresh(); expect(trailerOptions('water', 'tank', s)).toEqual(['tank']); expect(bestTrailer('hot', 'insulated', s)).toBe('insulated'); expect(trailerOptions('dry', 'open', s)).toEqual(['open']); });
  it('المركبة الأبطأ تأخذ وقتًا أوسع', () => { expect(fairPar(100, VEHICLES.pickup)).toBe(100); expect(fairPar(100, VEHICLES.donkey)).toBeGreaterThan(200); });
  it('تصدير الحفظ واستيراده يرجع نفس الحفظ، والملف الغريب مرفوض', () => { const s = fresh(); s.points = 77; buy({ type: 'upgrade', id: 'crew' }, s); s.stars['rimal-1'] = { stars: 3, best: 93 }; s.settings.driver = 'woman'; expect(importSave(exportSave(s))).toEqual(s); for (const t of ['', '{}', '{"points":5}', '[]', '{"app":"other","version":3}', '{"app":"be-human-aid-game","version":9}']) expect(importSave(t)).toBeNull(); });
  it('ينقل الإصدار 2 ويرفض مركبة غير معروفة أو غير مملوكة', () => { const s = migrate({ version: 2, points: 160, stars: { 'rimal-1': { stars: 2, best: 80 } }, settings: { swap: true }, owned: { vehicles: ['jet', 'tuktuk', 'constructor'] }, pick: { vehicle: 'reefer' }, upgrades: { brakes: 99, tyres: -2 } }); expect(s).toMatchObject({ version: 3, points: 160, owned: { vehicles: ['pickup', 'tuktuk'] }, pick: { vehicle: 'pickup' }, upgrades: { brakes: 3, tyres: 0 }, settings: { swap: true, driver: 'man' } }); });
});
describe('العائلات', () => {
for (const aid of Object.keys(AID) as AidType[]) it(`${aid}: لكل بطاقة طرد واحد صحيح، والأولوية أول الدور`, () => { const rules = AID[aid].parcels.map((q) => q.rule), used = new Set<string>(); expect(new Set(rules).size).toBe(4); for (let s = 0; s < 40; s++) { const f = families(s, s % 3, 6, aid); expect(f).toHaveLength(6); let seen = false; for (const q of f) { expect(rules).toContain(q.want); used.add(q.want); expect(wants(q, aid)).toBe(q.want); expect(q.size).toBeGreaterThan(1); if (!q.priority) seen = true; else expect(seen).toBe(false); } expect(new Set(f.map((q) => q.name)).size).toBe(6); } expect(used.size).toBe(4); });
});
describe('بيانات المراحل', () => {
  const dir = 'src/data/levels/';
  for (const f of readdirSync(dir)) it(`${f}: مسار ممكن ونقاط قابلة للوصول`, () => {
    const L = JSON.parse(readFileSync(dir + f, 'utf8')); const roads = new Roads(JSON.parse(readFileSync(`src/data/maps/${L.map}.json`, 'utf8')) as MapData);
    expect(L.stops.length).toBeGreaterThan(0); expect(L.stops.reduce((s: number, q: { families: number }) => s + q.families, 0)).toBe(L.families);
    expect(L.aid in AID).toBe(true); expect(fits(L.trailer, L.aid)).toBe(true); expect(L.id).toBe(f.replace('.json', '')); expect(MISSION_IDS).toContain(L.id);
    const items = makeItems(L.cargo); if (L.aid !== 'water') { autoArrange(items); expect(items.length).toBeGreaterThan(0); expect(items.every((i) => i.placed)).toBe(true); expect(items.some((i) => crushed(items, i))).toBe(false); }
    const cells = items.reduce((n, i) => n + ITEMS[i.kind].len, 0); expect(cells).toBeLessThanOrEqual(GRID.w * GRID.l * GRID.h);
    let from: P = L.depot; for (const s of L.stops) {
      expect(s.nameKey in STOPS).toBe(true); const n = roads.nearest(s.at[0], s.at[1], true)!; expect(n.d).toBeLessThan(6);
      const r = roads.route(from, s.at); expect(r.length).toBeGreaterThan(1); const p = new Path(r); expect(p.length).toBeGreaterThan(80); expect(p.length).toBeLessThan(2500);
      for (let d = 0; d < p.length; d += 5) { const q = p.at(d); expect(roads.push(q.x, q.z)).toBeNull(); }
      from = s.at;
    }
  });
  for (const f of readdirSync(dir)) it(`${f}: لا التفاف عند المحطات، والخط يمتد بعد آخر محطة، ولا يمر بشارع مغلق`, () => {
    const L = JSON.parse(readFileSync(dir + f, 'utf8')), roads = new Roads(JSON.parse(readFileSync(`src/data/maps/${L.map}.json`, 'utf8')) as MapData, L.closed), T = roads.trip(L.depot, L.stops.map((s: { at: P }) => s.at));
    expect(T.stopS).toHaveLength(L.stops.length); expect(T.path.length - T.trip).toBeGreaterThan(55); expect(L.parTime).toBeGreaterThan(T.trip / 9);
    for (let d = 6; d < T.path.length - 6; d += 3) { const p = T.path.at(d - 5), q = T.path.at(d + 5), m = T.path.at(d); expect(p.dx * q.dx + p.dz * q.dz).toBeGreaterThan(-0.2); if (d < T.trip) expect(roads.push(m.x, m.z)).toBeNull(); }
    expect(roads.edges.filter((e) => e.closed).length > 0).toBe(L.closed.length > 0); for (const b of roads.barriers) { expect(T.path.project(b.x, b.z).d).toBeGreaterThan(3); expect(roads.push(b.x, b.z)).not.toBeNull(); }
    expect(roads.nearest(L.landmark.at[0], L.landmark.at[1], true)!.d).toBeGreaterThan(2); // المعلم ليس وسط الشارع
  });
  it('عشرة خطوط بثلاث مراحل وست مهمات سريعة وست أيام صعبة، ولكل خط معلم وإضاءة مختلفة بين مراحله', () => {
    const all = MISSION_IDS.map((m) => JSON.parse(readFileSync(`${dir}${m}.json`, 'utf8'))); expect(readdirSync(dir)).toHaveLength(42); expect(all.filter((L) => L.quick)).toHaveLength(6); expect(new Set(MISSION_IDS.map((m) => MISSIONS[m].title)).size).toBe(42);
    const marks = LINE_IDS.map((l) => { const own = all.filter((L) => L.line === l && !/^(quick|hard)-/.test(L.id)); expect(own).toHaveLength(3); expect(new Set(own.map((L) => L.timeOfDay)).size).toBe(3); return own[0].landmark.type; }); expect(new Set(marks).size).toBe(10);
    for (const L of all) expect(MISSIONS[L.id as MissionId].line).toBe(L.line);
    for (const k of ['rain', 'night', 'dawn', 'sunset', 'noon']) expect(all.some((L) => L.timeOfDay === k || L.weather === k)).toBe(true); expect(all.filter((L) => L.convoy).length).toBeGreaterThan(1); expect(new Set(all.map((L) => L.aid)).size).toBe(10);
  });
});
describe('الحوار', () => { it('80 جملة على الأقل، قصيرة ودون تكرار', () => { const all = Object.values(DIALOGUE).flat(); expect(all.length).toBeGreaterThanOrEqual(80); expect(new Set(all).size).toBe(all.length); for (const s of all) expect(s.length).toBeLessThan(75); }); });

describe('أيام صعبة', () => {
  it('كل مهمة لها صفحة موثّقة، وتُفتح كلها بعد أول توصيلة ولا تدخل في نجوم الخط', () => {
    expect(HARD).toHaveLength(6); expect(DIARY.map((d) => d.mission).filter(Boolean).sort()).toEqual([...HARD].sort()); expect(new Set(DIARY.map((d) => d.id)).size).toBe(DIARY.length);
    for (const d of DIARY) { expect(d.url).toMatch(/^https:\/\//); expect(d.source).toMatch(/20\d\d$/); }
    const s = fresh(); expect(HARD.some((m) => unlocked(m, s))).toBe(false); s.stars['rimal-1'] = { stars: 1, best: 50 }; expect(HARD.every((m) => unlocked(m, s))).toBe(true); s.stars['hard-water'] = { stars: 3, best: 95 }; expect(lineStars('jabalia', s)).toBe(0); expect(lineOpen('jabalia', s)).toBe(false);
  });
  it('الكلام لا يذكر جهات ولا سلاحًا', () => { for (const d of DIARY) expect(`${d.title}${d.text}${d.life}${d.source}`).not.toMatch(/أونروا|الأمم المتحدة|يونيسف|قصف|صاروخ|جيش|احتلال|حماس|إسرائيل/); });
});
