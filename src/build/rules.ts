import type { ItemKind } from '../data/aid';
import { condition, GRID, place, SPOILED, type Item } from '../gameplay/cargo';

/** قواعد «نعمّرها» وحدها، بلا رسم ولا واجهة، لتُختبر مباشرة. */
export type JobId = 'rubble' | 'bakery' | 'play';
export const JOBS: Record<JobId, { /** رقم المحطة على المسار */ leg: number; pay: number; cargo: Partial<Record<ItemKind, number>> }> = {
  rubble: { leg: 2, pay: 30, cargo: {} }, // الأجرة لكل نقلة جرّافة
  bakery: { leg: 0, pay: 260, cargo: { oven: 1, cement: 4, glass: 4 } },
  play: { leg: 1, pay: 240, cargo: { swing: 1, slide: 1, turf: 4, balls: 1, sapling: 3 } },
};
export const JOB_IDS = Object.keys(JOBS) as JobId[];
export const SCOOPS = 10;
export type TouchId = 'lights' | 'trees' | 'mural' | 'tea' | 'solar' | 'truck';
export const TOUCHES: Record<TouchId, number> = { lights: 90, trees: 70, mural: 80, tea: 60, solar: 100, truck: 250 };
export const TOUCH_IDS = Object.keys(TOUCHES) as TouchId[];
/** ثمن إصلاح ما وصل مكسورًا. */
export const REPAIR = { window: 20, tree: 10 } as const;
export const AWNINGS = [0xc4472a, 0x1f4e9c, 0x2f7d4f, 0xe0a52c] as const;

export interface Hara {
  v: 1; money: number; /** نقلات الركام الباقية */ left: number; done: Record<JobId, boolean>; /** شبابيك المخبز: صاحٍ أم نايلون */ windows: boolean[]; /** الشتلات: خضرا أم ذبلانة */ trees: boolean[];
  awning: number; touches: TouchId[]; /** السهرة بعد اكتمال الحارة */ evening: boolean; party: boolean; trips: number; kg: number; before: string;
}
export const fresh = (): Hara => ({ v: 1, money: 0, left: SCOOPS, done: { rubble: false, bakery: false, play: false }, windows: [], trees: [], awning: 0, touches: [], evening: false, party: false, trips: 0, kg: 0, before: '' });
const KEY = 'nammerha-demo';
const num = (v: unknown, a: number, z: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(z, Math.max(a, Math.round(v))) : d);
/** يقرأ أي حفظ ويصلّح الناقص والغريب منه. */
export function parse(raw: string | null): Hara {
  const f = fresh(); let o: Partial<Hara>;
  try { o = JSON.parse(raw ?? '') as Partial<Hara>; } catch { return f; }
  if (!o || typeof o !== 'object' || o.v !== 1) return f;
  const flags = (v: unknown, n: number) => (Array.isArray(v) ? v.slice(0, n).map(Boolean) : []);
  const done = { rubble: !!o.done?.rubble, bakery: !!o.done?.bakery, play: !!o.done?.play }; if (!done.rubble) done.bakery = done.play = false;
  const pad = (v: boolean[], n: number, on: boolean) => (on ? Array.from({ length: n }, (_, i) => v[i] ?? true) : []);
  return { v: 1, money: num(o.money, 0, 99999, 0), left: done.rubble ? 0 : num(o.left, 1, SCOOPS, SCOOPS), done, windows: pad(flags(o.windows, 4), 4, done.bakery), trees: pad(flags(o.trees, 3), 3, done.play), awning: num(o.awning, 0, AWNINGS.length - 1, 0),
    touches: Array.isArray(o.touches) ? TOUCH_IDS.filter((t) => o.touches!.includes(t)) : [], evening: !!o.evening && done.bakery && done.play, party: !!o.party && done.bakery && done.play, trips: num(o.trips, 0, 9999, 0), kg: num(o.kg, 0, 9e6, 0), before: typeof o.before === 'string' && o.before.startsWith('data:image/jpeg;base64,') ? o.before : '' };
}
export function load(): Hara { try { return parse(localStorage.getItem(KEY)); } catch { return fresh(); } }
export function store(h: Hara) { try { localStorage.setItem(KEY, JSON.stringify(h)); } catch { /* التخزين مغلق أو ممتلئ: تكمل بلا حفظ */ } }

export const open = (h: Hara, j: JobId) => !h.done[j] && (j === 'rubble' || h.done.rubble);
export const allDone = (h: Hara) => JOB_IDS.every((j) => h.done[j]);
/** كم رجعت الحارة، من مئة: الطلبيات ثم اللمسات، وكل مكسور ينقّص. */
export function progress(h: Hara) {
  const clear = h.done.rubble ? 20 : ((SCOOPS - h.left) / SCOOPS) * 20, broken = [...h.windows, ...h.trees].filter((x) => !x).length;
  return Math.max(0, Math.round(clear + (h.done.bakery ? 30 : 0) + (h.done.play ? 30 : 0) + h.touches.filter((t) => t !== 'truck').length * 4 - broken * 2));
}

/** الجرّافة ترمي في صف؛ والنقلة تنزل في أوطى خانة منه، والوسط أولًا. */
export function scoopInto(items: Item[], row: number): Item | null {
  const it = items.find((i) => !i.placed); if (!it) return null;
  const h = (x: number, y: number) => items.filter((o) => o.placed && o.x === x && o.y === y).length;
  const rows = Array.from({ length: GRID.l }, (_, y) => y).sort((a, b) => Math.abs(a - row) - Math.abs(b - row) || a - b);
  for (const y of rows) { const x = [1, 0, 2].filter((c) => h(c, y) < GRID.h).sort((a, b) => h(a, y) - h(b, y))[0]; if (x !== undefined && place(items, it, x, y)) return it; }
  return null;
}

export interface Bill { job: JobId; pay: number; tip: number; share: number; broken: { kind: ItemKind; n: number }[]; /** نقلات وقعت عالطريق */ fell: number; left: number }
/** يسلّم الحمولة: يحسب الأجرة ويغيّر حال الحارة. المكسور لا يوقف البناء، بل يظهر فيه. */
export function settle(h: Hara, job: JobId, items: Item[], trust: number): Bill {
  const on = items.filter((i) => i.placed), bad = on.filter((i) => i.health < SPOILED), share = condition(on), tip = trust >= 97 ? 30 : 0, kinds = [...new Set(bad.map((i) => i.kind))];
  const b: Bill = { job, pay: 0, tip, share, broken: job === 'rubble' ? [] : kinds.map((kind) => ({ kind, n: bad.filter((i) => i.kind === kind).length })), fell: job === 'rubble' ? bad.length : 0, left: 0 };
  if (job === 'rubble') { b.pay = Math.round(JOBS.rubble.pay * (on.length - bad.length * 0.5)); h.left = Math.max(0, h.left - on.length); if (!h.left) h.done.rubble = true; }
  else {
    b.pay = Math.round(JOBS[job].pay * (0.4 + 0.6 * share)); h.done[job] = true; const fine = (k: ItemKind) => on.filter((i) => i.kind === k).map((i) => i.health >= SPOILED);
    if (job === 'bakery') h.windows = fine('glass'); else h.trees = fine('sapling');
  }
  b.left = h.left; h.money += b.pay + tip; h.trips++; return b;
}
export const canBuy = (h: Hara, t: TouchId) => !h.touches.includes(t) && h.money >= TOUCHES[t] && h.done.rubble && (t !== 'mural' || h.done.play) && (t !== 'tea' || h.done.bakery);
export function buy(h: Hara, t: TouchId): boolean { if (!canBuy(h, t)) return false; h.money -= TOUCHES[t]; h.touches.push(t); return true; }
export const repairCost = (h: Hara) => h.windows.filter((x) => !x).length * REPAIR.window + h.trees.filter((x) => !x).length * REPAIR.tree;
export function repair(h: Hara): boolean { const c = repairCost(h); if (!c || h.money < c) return false; h.money -= c; h.windows = h.windows.map(() => true); h.trees = h.trees.map(() => true); return true; }
