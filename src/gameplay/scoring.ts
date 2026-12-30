import { clamp } from '../core/math';
export interface Outcome { condition: number; correct: number; served: number; trust: number; seconds: number; par: number; timed: boolean }
export interface Score { cargo: number; accuracy: number; trust: number; time: number; total: number; stars: 0 | 1 | 2 | 3; points: number }
export function score(o: Outcome): Score {
  const cargo = Math.round(40 * clamp(o.condition, 0, 1));
  const accuracy = Math.round(30 * (o.served ? clamp(o.correct / o.served, 0, 1) : 0));
  const trust = Math.round(20 * clamp(o.trust / 100, 0, 1));
  const time = o.timed ? Math.round(10 * clamp(1 - (o.seconds - o.par) / o.par, 0, 1)) : 10;
  const total = cargo + accuracy + trust + time;
  return { cargo, accuracy, trust, time, total, stars: total >= 90 ? 3 : total >= 70 ? 2 : total >= 50 ? 1 : 0, points: total * 2 };
}
