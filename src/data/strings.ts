import { t } from '../core/lang';
import * as ar from './strings.ar';
import * as en from './strings.en';
export { MISSION_IDS, type MissionId } from './strings.ar';
export type StopKey = keyof typeof ar.STOPS;
export const STOPS: Record<StopKey, string> = t<Record<StopKey, string>>(ar.STOPS, en.STOPS);
/** لافتات العالم عربية دائمًا: الشارع في غزة، والواجهة وحدها تتبدّل. */
export const SIGNS: Record<StopKey, string> = ar.STOPS;
export const LINES = t(ar.LINES, en.LINES);
export const MISSIONS = Object.fromEntries(ar.MISSION_IDS.map((k) => [k, { line: ar.MISSIONS[k].line, ...t(ar.MISSIONS, en.MISSIONS)[k] }])) as Record<ar.MissionId, { line: (typeof ar.MISSIONS)[ar.MissionId]['line']; title: string; note: string }>;
