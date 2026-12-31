import { TRAILERS, UPGRADES, VEHICLES, type TrailerId, type Upgrades, type VehicleId } from '../data/vehicles';
export type Difficulty = 'calm' | 'normal' | 'expert';
export type QualityPref = 'auto' | 'low' | 'medium' | 'high' | 'ultra';
export interface Save {
  version: 3;
  points: number;
  stars: Record<string, { stars: number; best: number }>;
  owned: { vehicles: VehicleId[]; trailers: TrailerId[] };
  pick: { vehicle: VehicleId; trailer: TrailerId };
  upgrades: Upgrades;
  settings: { difficulty: Difficulty; quality: QualityPref; music: boolean; sfx: boolean; swap: boolean; driver: 'man' | 'woman'; musicVol: number; sfxVol: number; steer: number; shake: boolean; haptics: boolean };
  /** لمسات الكابتن لكل مهمة، ومحاولات متعثرة متتالية تفتح مساعدة عادلة، وهل انتهى الدرس الأول */
  medals: Record<string, Medal[]>; tries: Record<string, number>; taught: boolean;
}
export const MEDALS = ['clean', 'sure', 'kind'] as const;
export type Medal = (typeof MEDALS)[number];
const KEY = 'be-human-aid';
export const fresh = (): Save => ({
  version: 3, points: 0, stars: {},
  owned: { vehicles: ['pickup'], trailers: ['open'] }, pick: { vehicle: 'pickup', trailer: 'open' },
  upgrades: { brakes: 0, tyres: 0, tarp: 0, insulation: 0, crew: 0 },
  settings: { difficulty: 'normal', quality: 'auto', music: true, sfx: true, swap: false, driver: 'man', musicVol: 0.8, sfxVol: 0.8, steer: 1, shake: true, haptics: true },
  medals: {}, tries: {}, taught: false,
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
  const num = (v: unknown, a: number, z: number, x: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(z, Math.max(a, v)) : x), ID = /^[a-z0-9-]{1,40}$/;
  for (const [k, v] of Object.entries(rec(o.medals))) if (ID.test(k) && Array.isArray(v)) { const l = MEDALS.filter((m) => v.includes(m)); if (l.length) d.medals[k] = l; }
  for (const [k, v] of Object.entries(rec(o.tries))) if (ID.test(k)) d.tries[k] = Math.floor(num(v, 0, 9, 0));
  // من لعب قبل هذا الإصدار لا يحتاج الدرس
  d.taught = bool(o.taught, Object.keys(d.stars).length > 0);
  d.settings = {
    difficulty: one(s.difficulty, ['calm', 'normal', 'expert'], 'normal'),
    quality: one(s.quality, ['auto', 'low', 'medium', 'high', 'ultra'], 'auto'),
    music: bool(s.music, true), sfx: bool(s.sfx, true), swap: bool(s.swap, false),
    driver: one(s.driver, ['man', 'woman'], 'man'), musicVol: num(s.musicVol, 0, 1, 0.8), sfxVol: num(s.sfxVol, 0, 1, 0.8), steer: num(s.steer, 0.6, 1.4, 1), shake: bool(s.shake, true), haptics: bool(s.haptics, true),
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
