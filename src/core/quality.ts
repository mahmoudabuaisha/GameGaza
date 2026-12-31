import type { QualityPref } from './save';
export interface Tier { id: 'low' | 'medium' | 'high' | 'ultra'; pixel: number; shadow: number; shadowRange: number; texture: number; detail: boolean; people: number; walkers: number; range: number; mirrors: boolean; dust: number; aa: boolean; /** إخراج سينمائي بتمريرات إضافية */ post: boolean }
export const TIERS: Record<Tier['id'], Tier> = {
  low: { id: 'low', pixel: 1, shadow: 512, shadowRange: 26, texture: 512, detail: false, people: 12, walkers: 12, range: 0.6, mirrors: false, dust: 40, aa: false, post: false },
  medium: { id: 'medium', pixel: 1.5, shadow: 1024, shadowRange: 34, texture: 1024, detail: true, people: 26, walkers: 24, range: 0.85, mirrors: true, dust: 90, aa: true, post: true },
  high: { id: 'high', pixel: 2, shadow: 2048, shadowRange: 36, texture: 1024, detail: true, people: 40, walkers: 40, range: 1, mirrors: true, dust: 160, aa: true, post: true },
  ultra: { id: 'ultra', pixel: 2.5, shadow: 4096, shadowRange: 58, texture: 2048, detail: true, people: 48, walkers: 48, range: 1.3, mirrors: true, dust: 240, aa: true, post: true },
};
export function chooseTier(pref: QualityPref): Tier {
  const touch = matchMedia('(pointer: coarse)').matches; if (pref !== 'auto') return touch && pref === 'medium' ? { ...TIERS.medium, post: false } : TIERS[pref];
  const cores = navigator.hardwareConcurrency || 4, mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
  if (touch) return cores <= 4 || mem <= 3 ? TIERS.low : { ...TIERS.medium, post: false };
  return cores >= 6 ? TIERS.high : TIERS.medium;
}
/** يراقب زمن الإطار ويوقف الإخراج السينمائي ثم يخفض الدقة ثم الظلال عند الهبوط المستمر. */
export class Governor {
  private acc = 0; private n = 0; private bad = 0; scale = 1;
  constructor(private target: number, private onDrop: (step: number) => void) {}
  private step = 0;
  frame(dt: number) {
    if (dt > 0.25) return;
    this.acc += dt; this.n++;
    if (this.acc < 2) return;
    const fps = this.n / this.acc; this.acc = this.n = 0;
    this.bad = fps < this.target ? this.bad + 1 : 0;
    if (this.bad >= 2 && this.step < 4) { this.bad = 0; this.onDrop(++this.step); }
  }
}
