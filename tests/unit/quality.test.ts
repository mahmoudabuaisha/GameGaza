import { describe, expect, it } from 'vitest';
import { Governor } from '../../src/core/quality';
const play = (g: Governor, fps: number, sec: number) => { for (let i = 0; i < fps * sec; i++) g.frame(1 / fps); };
const make = () => { const scales: number[] = [], levels: number[] = []; return { scales, levels, g: new Governor(40, 30, (s) => scales.push(s), (n) => levels.push(n)) }; };
describe('الخفض التلقائي للجودة', () => {
  it('يخفض الدقة أولًا عند هبوط مستمر، ويتوقف عن المحاولة إذا لم ينفع شيء', () => { const q = make(); play(q.g, 20, 60); expect(q.scales.slice(0, 4)).toEqual([0.88, 0.77, 0.68, 0.6]); expect(q.levels).toEqual([1, 2, 3, 0]); expect(q.g.scale).toBe(1); const n = q.scales.length; play(q.g, 20, 60); expect(q.scales.length).toBe(n); });
  it('لا يتأثر بإطارات جيدة ولا بتلعثم قصير', () => { const q = make(); play(q.g, 60, 20); play(q.g, 20, 0.6); play(q.g, 60, 20); expect(q.scales).toEqual([]); expect(q.levels).toEqual([]); });
  it('يتجاهل التوقف الطويل مثل تبويب مخفي', () => { const q = make(); for (let i = 0; i < 50; i++) q.g.frame(0.25); play(q.g, 60, 5); expect(q.scales).toEqual([]); });
});
