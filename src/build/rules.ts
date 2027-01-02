import type { ItemKind } from '../data/aid';
import { LINE_IDS, type LineId } from '../data/lines';
import { condition, GRID, place, SPOILED, type Item } from '../gameplay/cargo';
import { STREETS } from './lines';

/** قواعد «نعمّرها» وحدها، بلا رسم ولا واجهة، لتُختبر مباشرة. */
export type JobId = 'rubble' | 'house' | 'plot' | 'odd';
/** leg رقم المحطة على المسار. أجرة الركام لكل نقلة جرّافة. */
export const JOBS: Record<JobId, { leg: number; pay: number }> = { rubble: { leg: 2, pay: 30 }, house: { leg: 0, pay: 260 }, plot: { leg: 1, pay: 240 }, odd: { leg: 0, pay: 180 } };
export const JOB_IDS = Object.keys(JOBS) as JobId[];
export const cargoOf = (l: LineId, j: JobId) => (j === 'rubble' ? {} : STREETS[l][j].cargo);
export const SCOOPS = 10;
/** المشوار الغريب يتكرر بعد أول مرة، بنصف الأجرة. */
export const AGAIN = 90;
export type TouchId = 'lights' | 'trees' | 'mural' | 'tea' | 'solar';
export const TOUCHES: Record<TouchId, number> = { lights: 90, trees: 70, mural: 80, tea: 60, solar: 100 };
export const TOUCH_IDS = Object.keys(TOUCHES) as TouchId[];
/** الشركة: تُشترى مرة وتنفع في كل الشوارع. */
export type FirmId = 'truck' | 'springs' | 'straps' | 'digger' | 'workshop' | 'partner';
export const FIRM: Record<FirmId, number> = { truck: 250, springs: 350, straps: 400, digger: 500, workshop: 600, partner: 900 };
export const FIRM_IDS = Object.keys(FIRM) as FirmId[];
/** كم تخفّ الضربة بعد الترقية، وكم نقلة ركام تشيل المركبة الثانية. */
export const SOFT = 0.62, PARTNER = 3;
export const REPAIR = { window: 20, tree: 10 } as const;
export const AWNINGS = [0xc4472a, 0x1f4e9c, 0x2f7d4f, 0xe0a52c] as const;

export interface StreetSave {
  /** نقلات الركام الباقية */ left: number; done: Record<JobId, boolean>; /** شبابيك المبنى: صاحٍ أم نايلون */ windows: boolean[]; /** الشتلات: خضرا أم ذبلانة */ trees: boolean[];
  awning: number; touches: TouchId[]; /** السهرة بعد اكتمال الشارع */ evening: boolean; party: boolean; before: string;
}
export interface Hara { v: 2; money: number; cur: LineId; st: Record<LineId, StreetSave>; firm: FirmId[]; trips: number; kg: number }
const AWNING: Partial<Record<LineId, number>> = { shati: 1, nuseirat: 3, mawasi: 2, khan: 3 };
export const freshStreet = (l: LineId): StreetSave => ({ left: SCOOPS, done: { rubble: false, house: false, plot: false, odd: false }, windows: [], trees: [], awning: AWNING[l] ?? 0, touches: [], evening: false, party: false, before: '' });
export const fresh = (): Hara => ({ v: 2, money: 0, cur: 'rimal', st: Object.fromEntries(LINE_IDS.map((l) => [l, freshStreet(l)])) as Record<LineId, StreetSave>, firm: [], trips: 0, kg: 0 });
export const here = (h: Hara) => h.st[h.cur];

const KEY = 'nammerha', OLD = 'nammerha-demo';
const num = (v: unknown, a: number, z: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(z, Math.max(a, Math.round(v))) : d);
type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
function street(l: LineId, raw: unknown): StreetSave {
  const o = obj(raw), d = obj(o.done), done = { rubble: d.rubble === true, house: d.house === true, plot: d.plot === true, odd: d.odd === true }; if (!done.rubble) done.house = done.plot = done.odd = false;
  const flags = (v: unknown, n: number, on: boolean) => (on ? Array.from({ length: n }, (_, i) => (Array.isArray(v) && i < v.length ? !!v[i] : true)) : []), full = done.house && done.plot;
  return { left: done.rubble ? 0 : num(o.left, 1, SCOOPS, SCOOPS), done, windows: flags(o.windows, 4, done.house), trees: flags(o.trees, 3, done.plot), awning: num(o.awning, 0, AWNINGS.length - 1, AWNING[l] ?? 0), touches: Array.isArray(o.touches) ? TOUCH_IDS.filter((t) => (o.touches as unknown[]).includes(t)) : [], evening: o.evening === true && full, party: o.party === true && full, before: typeof o.before === 'string' && o.before.startsWith('data:image/jpeg;base64,') ? o.before : '' };
}
/** حفظ التجربة الأولى كان شارعًا واحدًا: يصير شارع الرمال. */
function upgrade(o: Raw): Raw { const d = obj(o.done), t = Array.isArray(o.touches) ? o.touches : []; return { v: 2, money: o.money, trips: o.trips, kg: o.kg, cur: 'rimal', firm: t.includes('truck') ? ['truck'] : [], st: { rimal: { ...o, done: { rubble: d.rubble, house: d.bakery, plot: d.play } } } }; }
/** يقرأ أي حفظ ويصلّح الناقص والغريب منه. */
export function parse(raw: string | null): Hara {
  const f = fresh(); let o: Raw; try { o = obj(JSON.parse(raw ?? '')); } catch { return f; }
  if (o.v === 1) o = upgrade(o); if (o.v !== 2) return f;
  const S = obj(o.st), h: Hara = { v: 2, money: num(o.money, 0, 99999, 0), cur: LINE_IDS.includes(o.cur as LineId) ? (o.cur as LineId) : 'rimal', st: Object.fromEntries(LINE_IDS.map((l) => [l, street(l, S[l])])) as Record<LineId, StreetSave>, firm: Array.isArray(o.firm) ? FIRM_IDS.filter((t) => (o.firm as unknown[]).includes(t)) : [], trips: num(o.trips, 0, 99999, 0), kg: num(o.kg, 0, 9e7, 0) };
  if (!streetOpen(h, h.cur)) h.cur = 'rimal'; return h;
}
export function load(): Hara { try { return parse(localStorage.getItem(KEY) ?? localStorage.getItem(OLD)); } catch { return fresh(); } }
/** إذا امتلأ التخزين تُترك صور «قبل» أولًا، فالتقدّم أهم. */
export function store(h: Hara) {
  try { localStorage.setItem(KEY, JSON.stringify(h)); } catch { try { localStorage.setItem(KEY, JSON.stringify(h, (k, v: unknown) => (k === 'before' ? '' : v))); } catch { /* التخزين مغلق: تكمل بلا حفظ */ } }
}

/** الشارع التالي يُفتح بأول بناية أو ساحة في الذي قبله. */
export const streetOpen = (h: Hara, l: LineId) => { const i = LINE_IDS.indexOf(l); if (i <= 0) return true; const p = h.st[LINE_IDS[i - 1]!].done; return p.house || p.plot; };
export const open = (h: Hara, j: JobId) => { const d = here(h).done; return j === 'rubble' ? !d.rubble : d.rubble && (j === 'odd' || !d[j]); };
export const payOf = (h: Hara, j: JobId) => (j === 'rubble' ? here(h).left * JOBS.rubble.pay : j === 'odd' && here(h).done.odd ? AGAIN : JOBS[j].pay);
export const allDone = (s: StreetSave) => s.done.rubble && s.done.house && s.done.plot;
/** كم رجع الشارع، من مئة: الطلبيات ثم اللمسات، وكل مكسور ينقّص. */
export function progress(s: StreetSave) {
  const clear = s.done.rubble ? 20 : ((SCOOPS - s.left) / SCOOPS) * 20, broken = [...s.windows, ...s.trees].filter((x) => !x).length;
  return Math.max(0, Math.round(clear + (s.done.house ? 25 : 0) + (s.done.plot ? 25 : 0) + (s.done.odd ? 10 : 0) + s.touches.length * 4 - broken * 2));
}
export const overall = (h: Hara) => Math.floor(LINE_IDS.reduce((a, l) => a + progress(h.st[l]), 0) / LINE_IDS.length);
/** الشركة تكبر بالشوارع والترقيات معًا: 0..4. */
export const rank = (h: Hara) => { const n = LINE_IDS.filter((l) => allDone(h.st[l])).length + h.firm.length; return n >= 16 ? 4 : n >= 10 ? 3 : n >= 5 ? 2 : n >= 2 ? 1 : 0; };

/** الجرّافة ترمي في صف؛ والنقلة تنزل في أوطى خانة منه، والوسط أولًا. */
export function scoopInto(items: Item[], row: number): Item | null {
  const it = items.find((i) => !i.placed); if (!it) return null;
  const h = (x: number, y: number) => items.filter((o) => o.placed && o.x === x && o.y === y).length;
  const rows = Array.from({ length: GRID.l }, (_, y) => y).sort((a, b) => Math.abs(a - row) - Math.abs(b - row) || a - b);
  for (const y of rows) { const x = [1, 0, 2].filter((c) => h(c, y) < GRID.h).sort((a, b) => h(a, y) - h(b, y))[0]; if (x !== undefined && place(items, it, x, y)) return it; }
  return null;
}

export interface Bill { job: JobId; pay: number; tip: number; share: number; broken: { kind: ItemKind; n: number }[]; /** نقلات وقعت عالطريق */ fell: number; left: number; /** نقلات شالتها المركبة الثانية */ mate: number; /** صلّحته الورشة */ mended: boolean; first: boolean }
/** يسلّم الحمولة: يحسب الأجرة ويغيّر حال الشارع. المكسور لا يوقف البناء، بل يظهر فيه. */
export function settle(h: Hara, job: JobId, items: Item[], trust: number): Bill {
  const s = here(h), on = items.filter((i) => i.placed), /** كل شباك وله حظه: المشوار الخشن يكسر بعضها قبل كلها */ bar = (i: Item) => { const n = on.filter((q) => q.kind === i.kind).indexOf(i); return job === 'rubble' || job === 'odd' ? SPOILED : SPOILED + [-0.3, -0.15, 0.02, 0.1][n % 4]!; }, bad = on.filter((i) => i.health < bar(i)), share = condition(on), tip = trust >= 97 ? 30 : 0, kinds = [...new Set(bad.map((i) => i.kind))], full = payOf(h, job);
  const b: Bill = { job, pay: 0, tip, share, broken: job === 'rubble' ? [] : kinds.map((kind) => ({ kind, n: bad.filter((i) => i.kind === kind).length })), fell: job === 'rubble' ? bad.length : 0, left: 0, mate: 0, mended: false, first: !s.done[job] };
  if (job === 'rubble') { const rest = Math.max(0, s.left - on.length); b.mate = h.firm.includes('partner') ? Math.min(rest, PARTNER) : 0; b.pay = Math.round(JOBS.rubble.pay * (on.length + b.mate - bad.length * 0.5)); s.left = rest - b.mate; if (!s.left) s.done.rubble = true; }
  else {
    b.pay = Math.round(full * (0.4 + 0.6 * share)); s.done[job] = true; const shop = h.firm.includes('workshop'), fine = (k: ItemKind) => on.filter((i) => i.kind === k).map((i) => shop || i.health >= bar(i));
    if (job === 'house') s.windows = fine('glass'); if (job === 'plot') s.trees = fine('sapling'); b.mended = shop && bad.length > 0;
  }
  b.left = s.left; h.money += b.pay + tip; h.trips++; return b;
}
export const canBuy = (h: Hara, t: TouchId) => { const s = here(h); return !s.touches.includes(t) && h.money >= TOUCHES[t] && s.done.rubble && (t !== 'mural' || s.done.plot) && (t !== 'tea' || s.done.house); };
export function buy(h: Hara, t: TouchId): boolean { if (!canBuy(h, t)) return false; h.money -= TOUCHES[t]; here(h).touches.push(t); return true; }
export function hire(h: Hara, f: FirmId): boolean { if (h.firm.includes(f) || h.money < FIRM[f]) return false; h.money -= FIRM[f]; h.firm.push(f); return true; }
export const repairCost = (s: StreetSave) => s.windows.filter((x) => !x).length * REPAIR.window + s.trees.filter((x) => !x).length * REPAIR.tree;
export function repair(h: Hara): boolean { const s = here(h), c = repairCost(s); if (!c || h.money < c) return false; h.money -= c; s.windows = s.windows.map(() => true); s.trees = s.trees.map(() => true); return true; }
