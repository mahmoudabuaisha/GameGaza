import type { Save } from '../core/save';
import type { AidType } from '../data/aid';
import { BALANCE } from '../config/balance';
import { LINE_IDS, type LineId } from '../data/lines';
import { MISSION_IDS, MISSIONS, type MissionId } from '../data/strings';
import { fits, TRAILERS, UPGRADE_PRICES, VEHICLES, type TrailerId, type UpgradeId, type Vehicle, type VehicleId } from '../data/vehicles';

/** مهمات الخط الثلاث، دون السريعة. */
export const missionsOf = (line: LineId): MissionId[] => MISSION_IDS.filter((m) => MISSIONS[m].line === line && !/^(quick|hard)-/.test(m));
/** فصل «أيام صعبة»: يُفتح كله بعد أول توصيلة في اللعبة، حتى لا يبقى مخفيًا آخر الطريق. */
export const HARD = MISSION_IDS.filter((m) => m.startsWith('hard-'));
export const lineStars = (line: LineId, s: Save) => missionsOf(line).reduce((n, m) => n + (s.stars[m]?.stars ?? 0), 0);
/** يُفتح الخط بأربع نجوم من تسع في الخط الذي قبله. */
export function lineOpen(line: LineId, s: Save): boolean { const i = LINE_IDS.indexOf(line); return i === 0 || missionsOf(line).some((m) => m in s.stars) || (lineOpen(LINE_IDS[i - 1]!, s) && lineStars(LINE_IDS[i - 1]!, s) >= BALANCE.unlockLine); }
/** داخل الخط: كل مهمة تفتح التي بعدها، والسريعة تُفتح بعد أول توصيلة فيه. ما لُعب مرة يبقى مفتوحًا. */
export function unlocked(id: MissionId, s: Save): boolean {
  if (id in s.stars) return true; if (id.startsWith('hard-')) return 'rimal-1' in s.stars; const line = MISSIONS[id].line, all = missionsOf(line); if (!lineOpen(line, s)) return false;
  if (id.startsWith('quick-')) return all[0]! in s.stars;
  const i = all.indexOf(id); return i === 0 || all[i - 1]! in s.stars;
}
export const nextMission = (s: Save): MissionId => MISSION_IDS.find((m) => unlocked(m, s) && !(m in s.stars)) ?? MISSION_IDS[0]!;
/** مقطورات اللاعب المناسبة للمعونة، ومعها مقطورة المخزن إعارةً حتى لا تُقفل أي مهمة. */
export function trailerOptions(aid: AidType, lent: TrailerId, s: Save): TrailerId[] { return (Object.keys(TRAILERS) as TrailerId[]).filter((t) => fits(t, aid) && (s.owned.trailers.includes(t) || t === lent)); }
export function bestTrailer(aid: AidType, lent: TrailerId, s: Save): TrailerId {
  const o = trailerOptions(aid, lent, s), good = o.filter((t) => TRAILERS[t].best.includes(aid));
  return good.find((t) => t === s.pick.trailer) ?? good[0] ?? o.find((t) => t === s.pick.trailer) ?? o[0]!;
}
/** المركبة البطيئة تأخذ وقتًا أوسع، فالاختيار ذوق وليس عقوبة. */
export const fairPar = (par: number, v: Vehicle) => par * (1 + Math.max(0, VEHICLES.pickup.maxSpeed / v.maxSpeed - 1) * 0.75);

export type Good = { type: 'vehicle'; id: VehicleId } | { type: 'trailer'; id: TrailerId } | { type: 'upgrade'; id: UpgradeId };
export function priceOf(g: Good, s: Save): number | null {
  if (g.type === 'vehicle') return s.owned.vehicles.includes(g.id) ? null : VEHICLES[g.id].price;
  if (g.type === 'trailer') return s.owned.trailers.includes(g.id) ? null : TRAILERS[g.id].price;
  return UPGRADE_PRICES[s.upgrades[g.id]] ?? null;
}
/** يخصم الثمن ويسلّم. يرجع false دون أي تغيير إذا النقاط ما بتكفي أو الشيء مملوك. */
export function buy(g: Good, s: Save): boolean {
  const p = priceOf(g, s); if (p === null || s.points < p) return false;
  s.points -= p;
  if (g.type === 'vehicle') { s.owned.vehicles.push(g.id); s.pick.vehicle = g.id; } else if (g.type === 'trailer') { s.owned.trailers.push(g.id); s.pick.trailer = g.id; } else s.upgrades[g.id]++;
  return true;
}
