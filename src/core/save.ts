import { TRAILERS, UPGRADES, VEHICLES, type TrailerId, type Upgrades, type VehicleId } from '../data/vehicles';
export type Difficulty = 'calm' | 'normal' | 'expert';
export type QualityPref = 'auto' | 'low' | 'medium' | 'high';
export interface Save {
  version: 3;
  points: number;
  stars: Record<string, { stars: number; best: number }>;
  owned: { vehicles: VehicleId[]; trailers: TrailerId[] };
  pick: { vehicle: VehicleId; trailer: TrailerId };
  upgrades: Upgrades;
  settings: { difficulty: Difficulty; quality: QualityPref; music: boolean; sfx: boolean; swap: boolean; driver: 'man' | 'woman' };
}
const KEY = 'be-human-aid';
export const fresh = (): Save => ({
  version: 3, points: 0, stars: {},
  owned: { vehicles: ['pickup'], trailers: ['open'] }, pick: { vehicle: 'pickup', trailer: 'open' },
  upgrades: { brakes: 0, tyres: 0, tarp: 0, insulation: 0, crew: 0 },
  settings: { difficulty: 'normal', quality: 'auto', music: true, sfx: true, swap: false, driver: 'man' },
});
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const one = <T>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);
/** يقبل أي إصدار سابق أو بيانات تالفة ويرجع حفظًا صالحًا. الإصدار 1 كان يحفظ النجوم أرقامًا فقط، والإصدار 2 بلا كراج. */
export function migrate(input: unknown): Save {
  const o = rec(input), d = fresh(), s = rec(o.settings);
  const pts = Number(o.points ?? o.score);
  d.points = Number.isFinite(pts) && pts > 0 ? Math.floor(pts) : 0;
  for (const [k, v] of Object.entries(rec(o.stars))) {
    const n = typeof v === 'number' ? v : Number(rec(v).stars), best = typeof v === 'number' ? 0 : Number(rec(v).best);
    if (Number.isFinite(n) && /^[a-z0-9-]{1,40}$/.test(k)) d.stars[k] = { stars: Math.min(3, Math.max(0, Math.floor(n))), best: Number.isFinite(best) ? Math.min(100, Math.max(0, best)) : 0 };
  }
  const own = rec(o.owned), list = <T extends string>(v: unknown, all: Record<T, unknown>, first: T): T[] => [first, ...new Set((Array.isArray(v) ? v : []).filter((k): k is T => typeof k === 'string' && Object.prototype.hasOwnProperty.call(all, k) && k !== first))];
  d.owned = { vehicles: list(own.vehicles, VEHICLES, 'pickup'), trailers: list(own.trailers, TRAILERS, 'open') };
  const pk = rec(o.pick); d.pick = { vehicle: one(pk.vehicle, d.owned.vehicles, 'pickup'), trailer: one(pk.trailer, d.owned.trailers, 'open') };
  const up = rec(o.upgrades); for (const k of Object.keys(UPGRADES) as (keyof Upgrades)[]) { const n = Number(up[k]); d.upgrades[k] = Number.isFinite(n) ? Math.min(3, Math.max(0, Math.floor(n))) : 0; }
  const bool = (v: unknown, x: boolean) => (typeof v === 'boolean' ? v : x);
  d.settings = {
    difficulty: one(s.difficulty, ['calm', 'normal', 'expert'], 'normal'),
    quality: one(s.quality, ['auto', 'low', 'medium', 'high'], 'auto'),
    music: bool(s.music, true), sfx: bool(s.sfx, true), swap: bool(s.swap, false),
    driver: one(s.driver, ['man', 'woman'], 'man'),
  };
  return d;
}
export function loadSave(): Save {
  try { return migrate(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return fresh(); }
}
export function writeSave(s: Save) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* وضع التصفح الخاص: نكمل دون حفظ */ }
}
const APP = 'be-human-aid-game';
export const exportSave = (s: Save) => JSON.stringify({ app: APP, ...s }, null, 1);
/** يرجع null إذا لم يكن النص ملف حفظ من هذه اللعبة. */
export function importSave(text: string): Save | null {
  try { const o = rec(JSON.parse(text)); return o.app === APP && typeof o.version === 'number' && o.version <= 3 ? migrate(o) : null; } catch { return null; }
}
