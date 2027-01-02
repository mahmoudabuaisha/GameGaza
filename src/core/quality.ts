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
/** درجات دقة الرسم: تُخفَّض أولًا لأنها أقل ما يُلاحَظ، وترجع عندما يتسع الوقت. */
const SCALES = [1, 0.88, 0.77, 0.68, 0.6];
/**
 * يثبّت عدد الإطارات: يعدّل دقة الرسم صعودًا ونزولًا كل نصف ثانية، ولا يُطفئ مؤثرًا (level) إلا إذا بقي العدد تحت الحد الأدنى.
 * إذا لم ينفع شيء فالسقف من الشاشة أو وضع توفير الطاقة، فيرجع كل شيء كما كان بدل أن تبهت الصورة بلا فائدة.
 */
export class Governor {
  private acc = 0; private n = 0; private worst = 0; private bad = 0; private good = 0; private rest = 2; private wait = 12; private probe = 0; private at = 0; private ref = 0; private first = 0; level = 0;
  constructor(private target: number, private floor: number, private onScale: (s: number) => void, private onLevel: (n: number) => void) {}
  get scale() { return SCALES[this.at]!; }
  private go(at: number) { if (at === this.at) return; this.at = at; this.rest = 1; this.onScale(SCALES[at]!); }
  private drop(n: number) { this.level = n; this.rest = 2; this.onLevel(n); }
  frame(dt: number) {
    if (dt >= 0.25) return; // تبويب مخفي أو تحميل
    this.acc += dt; this.n++; this.worst = Math.max(this.worst, dt);
    if (this.acc < 0.5 || this.n < 4) return;
    const fps = (this.n - 1) / (this.acc - this.worst); this.acc = this.n = this.worst = 0; // إطار واحد متعثر لا يُحسب
    if (this.rest > 0) { this.rest--; return; }
    if (this.probe) this.probe--;
    if (fps >= this.target * 0.92) {
      this.bad = 0; if (this.at && ++this.good >= this.wait) { this.good = 0; this.probe = 4; this.go(this.at - 1); } return;
    }
    this.good = 0; if (++this.bad < 2) return; this.bad = 0;
    if (!this.first) this.first = fps;
    if (this.probe) { this.probe = 0; this.wait = Math.min(120, this.wait * 2); this.go(this.at + 1); return; } // التجربة لم تنجح: ننتظر أطول قبل التالية
    if (!this.at) this.ref = fps;
    if (this.at < SCALES.length - 1) { this.go(this.at + 1); return; }
    const gained = fps > this.ref * 1.12;
    if (fps < this.floor && this.level < 3) { if (!gained) this.go(0); else this.ref = fps; this.drop(this.level + 1); return; }
    if (!gained && fps < this.first * 1.12) { if (this.level) this.drop(0); this.go(0); } // لا شيء نفع: السقف من خارج اللعبة
    this.target = fps; this.floor = Math.min(this.floor, fps * 0.8); this.first = 0;
  }
}
