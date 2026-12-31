import { describe, expect, it } from 'vitest';
import { Governor } from '../../src/core/quality';
const play = (g: Governor, fps: number, sec: number) => { for (let i = 0; i < fps * sec; i++) g.frame(1 / fps); };
describe('الخفض التلقائي للجودة', () => {
  it('يخفض عند هبوط مستمر، ويتوقف بعد أربع درجات', () => { const s: number[] = []; const g = new Governor(27, (n) => s.push(n)); play(g, 18, 5); expect(s).toEqual([1]); play(g, 18, 60); expect(s).toEqual([1, 2, 3, 4]); });
  it('لا يتأثر بإطارات جيدة ولا بتلعثم قصير', () => { const s: number[] = []; const g = new Governor(27, (n) => s.push(n)); play(g, 30, 30); play(g, 15, 2); play(g, 30, 30); expect(s).toEqual([]); });
  it('يتجاهل قفزة العودة من الخلفية', () => { const s: number[] = []; const g = new Governor(27, (n) => s.push(n)); for (let i = 0; i < 40; i++) g.frame(4); expect(s).toEqual([]); });
});
