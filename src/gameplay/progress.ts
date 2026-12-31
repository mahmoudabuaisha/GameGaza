import type { Save } from '../core/save';
import type { AidType } from '../data/aid';
import { MISSION_IDS, type MissionId } from '../data/strings.ar';
import { fits, TRAILERS, UPGRADE_PRICES, VEHICLES, type TrailerId, type UpgradeId, type Vehicle, type VehicleId } from '../data/vehicles';

/** المهمة العادية تفتحها التي قبلها، والسريعة تُفتح بعد أول توصيلة. */
export function unlocked(id: MissionId, s: Save): boolean {
  if (id === MISSION_IDS[0]) return true;
  if (id.startsWith('quick-')) return MISSION_IDS[0]! in s.stars;
  return MISSION_IDS[MISSION_IDS.indexOf(id) - 1]! in s.stars;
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
