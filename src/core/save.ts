export type Difficulty = 'calm' | 'normal' | 'expert';
export type QualityPref = 'auto' | 'low' | 'medium' | 'high';
export interface Save {
  version: 2;
  points: number;
  stars: Record<string, { stars: number; best: number }>;
  settings: { difficulty: Difficulty; quality: QualityPref; music: boolean; sfx: boolean; swap: boolean; driver: 'man' | 'woman' };
}
const KEY = 'be-human-aid';
export const fresh = (): Save => ({
  version: 2, points: 0, stars: {},
  settings: { difficulty: 'normal', quality: 'auto', music: true, sfx: true, swap: false, driver: 'man' },
});
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const one = <T>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);
/** يقبل أي إصدار سابق أو بيانات تالفة ويرجع حفظًا صالحًا. الإصدار 1 كان يحفظ النجوم أرقامًا فقط. */
export function migrate(input: unknown): Save {
  const o = rec(input), d = fresh(), s = rec(o.settings);
  const pts = Number(o.points ?? o.score);
  d.points = Number.isFinite(pts) && pts > 0 ? Math.floor(pts) : 0;
  for (const [k, v] of Object.entries(rec(o.stars))) {
    const n = typeof v === 'number' ? v : Number(rec(v).stars), best = typeof v === 'number' ? 0 : Number(rec(v).best);
    if (Number.isFinite(n)) d.stars[k] = { stars: Math.min(3, Math.max(0, Math.floor(n))), best: Number.isFinite(best) ? Math.min(100, Math.max(0, best)) : 0 };
  }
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
