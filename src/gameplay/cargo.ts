import type { Load } from '../vehicles/physics';
import { clamp } from '../core/math';
import { ITEMS, type ItemKind } from '../data/aid';

/** شبكة المقطورة: x عرضًا (0 يسار)، y طولًا (0 من الأمام)، z طبقات. */
export const GRID = { w: 3, l: 5, h: 3 } as const;
export interface Item { id: number; kind: ItemKind; x: number; y: number; z: number; rot: boolean; placed: boolean; health: number }

export const makeItems = (cargo: Partial<Record<ItemKind, number>>): Item[] => {
  const out: Item[] = [];
  for (const [kind, n] of Object.entries(cargo) as [ItemKind, number][])
    for (let i = 0; i < n; i++) out.push({ id: out.length, kind, x: 0, y: 0, z: 0, rot: false, placed: false, health: 1 });
  return out;
};
export const cells = (it: Pick<Item, 'kind' | 'x' | 'y' | 'rot'>): [number, number][] => {
  const n = ITEMS[it.kind].len;
  return Array.from({ length: n }, (_, i) => (it.rot ? [it.x + i, it.y] : [it.x, it.y + i]));
};
const heightAt = (items: Item[], x: number, y: number, skip: number) =>
  items.reduce((h, o) => (o.placed && o.id !== skip && cells(o).some(([a, b]) => a === x && b === y) ? Math.max(h, o.z + 1) : h), 0);

/** الطبقة التي يستقر عليها الصنف، أو ‎-1 إذا لا يجوز (خارج الشبكة، معلّق، أو أعلى من الحد). */
export function dropLayer(items: Item[], it: Item, x: number, y: number, rot: boolean): number {
  const cs = cells({ kind: it.kind, x, y, rot });
  if (cs.some(([a, b]) => a < 0 || b < 0 || a >= GRID.w || b >= GRID.l)) return -1;
  const hs = cs.map(([a, b]) => heightAt(items, a, b, it.id));
  return hs.every((h) => h === hs[0]) && hs[0]! < GRID.h ? hs[0]! : -1;
}
export function place(items: Item[], it: Item, x: number, y: number, rot = false): boolean {
  const z = dropLayer(items, it, x, y, rot);
  if (z < 0) return false;
  Object.assign(it, { x, y, z, rot, placed: true });
  return true;
}
export const above = (items: Item[], it: Item) => {
  const mine = cells(it);
  return items.filter((o) => o.placed && o.id !== it.id && o.z > it.z && cells(o).some(([a, b]) => mine.some(([c, d]) => a === c && b === d)));
};
/** لا يُرفع صنف فوقه غيره. */
export const canLift = (items: Item[], it: Item) => it.placed && above(items, it).length === 0;
export const crushed = (items: Item[], it: Item) => ITEMS[it.kind].fragile && above(items, it).some((o) => ITEMS[o.kind].kg >= ITEMS[it.kind].crush);

export function loadOf(items: Item[]): Load {
  let m = 0, f = 0, s = 0, c = 0;
  for (const it of items) {
    if (!it.placed) continue;
    const kg = ITEMS[it.kind].kg, cs = cells(it);
    const cx = cs.reduce((q, p) => q + p[0], 0) / cs.length, cy = cs.reduce((q, p) => q + p[1], 0) / cs.length;
    m += kg;
    s += kg * ((GRID.w - 1) / 2 - cx);
    f += kg * ((GRID.l - 1) / 2 - cy);
    c += kg * (it.z + 0.5);
  }
  if (!m) return { mass: 0, front: 0, side: 0, cg: 0.7 };
  return { mass: m, front: clamp(f / m / 1.2, -1, 1), side: clamp(s / m, -1, 1), cg: 0.75 + (c / m) * 0.45 };
}

export type Shock = { type: 'bump' | 'corner' | 'brake' | 'crash' | 'spill'; force: number };
/** حماية الحمولة من المقطورة والترقيات والمركبة؛ 1 يعني دون حماية. */
export interface Care { bump: number; wet: number; fall: number; cool: number; fresh: number }
export const BARE: Care = { bump: 1, wet: 1, fall: 1, cool: 1, fresh: 1 };
/** يوزّع الصدمة على الأصناف: الهش والعالي والمحشور تحت الثقيل يتأذّى أكثر. */
export function damage(items: Item[], s: Shock, c: Care = BARE): number {
  let total = 0;
  const base = { bump: 0.062, corner: 0.02, brake: 0.02, crash: 0.09, spill: 0.3 }[s.type];
  for (const it of items) {
    if (!it.placed) continue;
    const spec = ITEMS[it.kind], top = above(items, it).length === 0;
    if (s.type === 'spill' && !(top && it.z > 0) && it.kind !== 'water') continue;
    let k = s.type === 'corner' || s.type === 'brake' ? spec.lean : s.type === 'bump' ? spec.bump * c.bump : spec.fragile ? 1.8 : it.kind === 'water' ? 0.4 : 0.7;
    k *= 1 + it.z * 0.3;
    if (crushed(items, it)) k *= 2.2;
    if (s.type === 'bump' && it.y >= 3) k *= 1.25; // المؤخرة تقفز أكثر
    if (it.kind === 'veg' && top) k *= 0.55 + 1.1 * c.fall; // الصف العلوي يتطاير إن لم يمسكه قفص
    if (s.type === 'spill') k *= c.fall;
    if (it.kind === 'veg' || it.kind === 'milk') k *= c.fresh;
    const d = Math.min(it.health, base * k * Math.max(0, s.force));
    it.health -= d;
    total += d;
  }
  return total;
}
/** ماء على الحمولة: الصف السفلي في المؤخرة أقرب للعجلات. */
export function soak(items: Item[], force: number, c: Care = BARE): number {
  let total = 0;
  for (const it of items) { if (!it.placed) continue; const d = Math.min(it.health, 0.045 * ITEMS[it.kind].wet * force * c.wet * (it.y >= 2 ? 1.2 : 0.7) * (it.z ? 0.6 : 1)); it.health -= d; total += d; }
  return total;
}
/** الوجبة تبقى ممتازة فوق 60 درجة من 100، ثم تنزل قيمتها مع البرودة. */
export const HOT = 80;
export function chill(items: Item[], heat: number, dt: number) { if (heat < HOT) for (const it of items) if (it.placed && it.kind === 'pot') it.health = clamp(it.health - (1 - heat / HOT) * 0.02 * dt, 0, 1); }

/** خزان الماء: لا شبكة، بل نسبة تعبئة. الأقل من الحاجة لا يكفي العائلات. */
export const TANK = { max: 720, need: 0.6 } as const;
export function tankLoad(fill: number): Load { return { mass: TANK.max * fill, front: 0.12, side: 0, cg: 0.95 + fill * 0.22, fluid: clamp(3.4 * (1 - fill) + 0.08, 0, 1) }; }
export const SPOILED = 0.45;
export const condition = (items: Item[]) => (items.length ? items.reduce((s, i) => s + i.health, 0) / items.length : 1);
export const spoiled = (items: Item[]) => items.filter((i) => i.health < SPOILED).length;

/** «رتّبها عني»: الثقيل تحت وقدّام وفي الوسط، والهش آخر شيء فوق. */
export function autoArrange(items: Item[]) {
  for (const i of items) i.placed = false;
  const order = [...items].sort((a, b) => Number(ITEMS[a.kind].fragile) - Number(ITEMS[b.kind].fragile) || ITEMS[b.kind].kg - ITEMS[a.kind].kg);
  for (const it of order) {
    let best: [number, number, boolean] | null = null, score = Infinity;
    for (const rot of ITEMS[it.kind].len > 1 ? [false, true] : [false])
      for (let y = 0; y < GRID.l; y++)
        for (let x = 0; x < GRID.w; x++) {
          const z = dropLayer(items, it, x, y, rot);
          if (z < 0) continue;
          place(items, it, x, y, rot);
          const l = loadOf(items), bad = items.filter((o) => o.placed && crushed(items, o)).length;
          it.placed = false;
          const c = z * 3 + Math.abs(l.side) * 2 + Math.abs(l.front - 0.3) + bad * 50 + y * 0.05;
          if (c < score) { score = c; best = [x, y, rot]; }
        }
    if (best) place(items, it, ...best);
  }
  // حمل قليل وطويل قد يستقر ورا: يُدفع كله لقدّام ما دام في مكان
  while (items.length && loadOf(items).front < -0.12 && items.every((i) => i.placed && i.y > 0)) for (const i of items) i.y--;
}
