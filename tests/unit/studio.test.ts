import { reaches } from '../../src/world/buildings';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fresh, migrate } from '../../src/core/save';
import { Governor } from '../../src/core/quality';
import { Pad } from '../../src/core/pad';
import { Neighbours } from '../../src/gameplay/neighbours';
import { newBody } from '../../src/vehicles/physics';
import { DIALOGUE as AR } from '../../src/data/dialogue.ar';
import { DIALOGUE as EN } from '../../src/data/dialogue.en';

describe('الحفظ', () => {
  it('يقبل حفظًا قديمًا بلا الحقول الجديدة، ولا يعيد الدرس لمن لعب', () => {
    const s = migrate({ version: 3, points: 40, stars: { 'rimal-1': { stars: 2, best: 80 } }, settings: { quality: 'ultra' } });
    expect(s.taught).toBe(true); expect(s.settings.quality).toBe('ultra'); expect(s.settings.musicVol).toBe(0.8); expect(s.medals).toEqual({});
    expect(migrate(null).taught).toBe(false);
  });
  it('يرفض القيم الغريبة', () => {
    const s = migrate({ medals: { 'rimal-1': ['clean', 'x', 7], '<b>': ['clean'], a: 'no' }, tries: { 'rimal-1': 99, b: 'z' }, settings: { sfxVol: 9, steer: NaN, shake: 'yes' } });
    expect(s.medals).toEqual({ 'rimal-1': ['clean'] }); expect(s.tries['rimal-1']).toBe(9); expect(s.settings.sfxVol).toBe(1); expect(s.settings.steer).toBe(1); expect(s.settings.shake).toBe(true);
  });
  it('الجديد والمنقول متطابقان', () => expect(migrate(JSON.parse(JSON.stringify(fresh())))).toEqual(fresh()));
});

describe('يد التحكم', () => {
  afterEach(() => vi.unstubAllGlobals());
  const plug = (axes: number[], on: Record<number, number> = {}) => vi.stubGlobal('navigator', { getGamepads: () => [null, { connected: true, mapping: 'standard', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ value: on[i] ?? 0, pressed: (on[i] ?? 0) > 0.5 })) }] });
  it('العصا يمينًا تلف يمينًا، وأزرار الأسهم كذلك، والارتجاف الصغير مهمل', () => {
    plug([1, 0, 0, 0]); expect(new Pad().state()!.steer).toBeCloseTo(-1); plug([0, 0, 0, 0], { 15: 1 }); expect(new Pad().state()!.steer).toBeCloseTo(-1); plug([0, 0, 0, 0], { 14: 1 }); expect(new Pad().state()!.steer).toBeCloseTo(1); plug([0.1, 0, 0, 0], { 7: 0.4 }); expect(new Pad().state()!.steer).toBeCloseTo(0); expect(new Pad().state()!.gas).toBe(0.4);
  });
  it('الضغطة المستمرة تُحسب مرة', () => { plug([0, 0, 0, 0], { 0: 1 }); const p = new Pad(), press = vi.fn(); for (let i = 0; i < 5; i++) p.poll(0.016, { press, move: () => {} }); expect(press).toHaveBeenCalledTimes(1); });
  it('بلا يد لا شيء', () => { vi.stubGlobal('navigator', {}); expect(new Pad().state()).toBeNull(); });
});

describe('الجيران', () => {
  const setup = (shy: number) => { const p = { look: 'man', x: 3, y: 0, z: 8, h: Math.PI, pose: 0, stride: 0.8, visible: true, phase: 0 }, k = { p, path: null, s: 0, v: 1, pause: 0 }; return { p, k, n: new Neighbours({ walkers: [k] } as never, () => shy) }; };
  it('يسلّمون على الهادي مرة واحدة ثم يكملون', () => { const { p, n } = setup(0), b = newBody(0, 0, 0); b.v = 3; let g = 0; for (let i = 0; i < 600; i++) { g += n.update(1 / 60, b, false).greeted; if (i === 30) expect(p.pose).toBe(2); } expect(g).toBe(1); expect(p.pose).toBe(0); expect(p.stride).toBeGreaterThan(0); });
  it('المرور السريع الملاصق يخيفهم، ولا سلام بعده مباشرة', () => { const { n } = setup(0), b = newBody(0, 0, 0); b.v = 11; let s = 0; for (let i = 0; i < 60; i++) s += n.update(1 / 60, b, false).startled; expect(s).toBe(1); b.v = 3; let g = 0; for (let i = 0; i < 180; i++) g += n.update(1 / 60, b, false).greeted; expect(g).toBe(0); });
  it('الخجول لا يسلّم، والبعيد لا يرى', () => { const { n, p } = setup(1), b = newBody(0, 0, 0); b.v = 3; expect(n.update(1 / 60, b, false).greeted).toBe(0); p.z = 90; expect(n.update(1 / 60, b, true)).toEqual({ greeted: 0, startled: 0 }); });
});
it('جمل الجيران الجديدة باللغتين', () => { for (const k of ['hello', 'startle'] as const) expect(AR[k].length).toBe(EN[k].length); });

describe('ساحات التوزيع والمعالم', () => {
  const long: [number, number][] = [[-40, 5], [40, 5], [40, 15], [-40, 15]];
  it('مبنى طويل يقطع الساحة يُستبعد وإن بعدت زواياه', () => { expect(reaches(long, 0, 0, 9)).toBe(true); expect(reaches(long, 0, 10, 1)).toBe(true); expect(reaches(long, 0, -5, 9)).toBe(false); });
});

describe('مراقب الأداء', () => {
  /** جهاز وهمي: وقت ثابت للمعالج، ووقت رسم يتبع مساحة الصورة والمؤثرات، وسقف للشاشة. */
  const device = (o: { cpu: number; fill: number; cap: number; saves?: number }, target = 60, floor = 48) => {
    let scale = 1, level = 0; const log: string[] = [], g = new Governor(target, floor, (s) => { scale = s; log.push(`s${s}`); }, (n) => { level = n; log.push(`l${n}`); });
    const fps = () => Math.min(o.cap, 1000 / (o.cpu + o.fill * scale * scale * (1 - level * (o.saves ?? 0.2))));
    return { log, fps, get scale() { return scale; }, get level() { return level; }, o, /** يرجع نسبة الوقت فوق عدد معيّن */ play(sec: number, over = 0) { let ok = 0; for (let t = 0; t < sec; ) { const dt = 1 / fps(); if (fps() > over) ok += dt; g.frame(dt); t += dt; } return ok / sec; } };
  };
  it('جهاز قوي: لا يتغير شيء', () => { const d = device({ cpu: 3, fill: 8, cap: 60 }); d.play(60); expect(d.log).toEqual([]); });
  it('كرت شاشة متوسط: تنزل الدقة وحدها حتى يثبت قرب 60، بلا إطفاء مؤثر', () => { const d = device({ cpu: 3, fill: 24, cap: 60 }); d.play(10); expect(d.play(90, 54)).toBeGreaterThan(0.93); expect(d.level).toBe(0); expect(d.scale).toBeLessThan(1); });
  it('زحمة عابرة: ترجع الدقة كاملة بعدها', () => { const d = device({ cpu: 3, fill: 24, cap: 60 }); d.play(15); expect(d.scale).toBeLessThan(1); d.o.fill = 9; d.play(60); expect(d.scale).toBe(1); });
  it('لا يتأرجح على الحد: تغييرات قليلة في ثلاث دقائق', () => { const d = device({ cpu: 3, fill: 19, cap: 60 }); d.play(180); expect(d.log.length).toBeLessThan(16); });
  it('جهاز ضعيف جدًا: تُطفأ المؤثرات بالترتيب', () => { const d = device({ cpu: 3, fill: 90, cap: 60 }); d.play(60); expect(d.log.filter((x) => x[0] === 'l')).toEqual(['l1', 'l2', 'l3']); expect(d.fps()).toBeGreaterThan(40); });
  it('شاشة مقفلة على 30: ترجع الجودة كاملة ولا يعود يجرّب', () => { const d = device({ cpu: 3, fill: 8, cap: 30 }); d.play(60); expect(d.scale).toBe(1); expect(d.level).toBe(0); const n = d.log.length; d.play(60); expect(d.log.length).toBe(n); });
  it('جوال في وضع التوفير على 30: لا يُطفأ أي مؤثر', () => { const d = device({ cpu: 6, fill: 10, cap: 30 }, 45, 27); d.play(60); expect(d.scale).toBe(1); expect(d.log.some((x) => x[0] === 'l')).toBe(false); });
});
describe('أقرب شارع', () => {
  it('الفهرس المكاني يعطي نتيجة فحص كل المقاطع نفسها', async () => {
    const { Roads } = await import('../../src/world/roads'), map = (await import('../../src/data/maps/khan.json')).default as never, R = new Roads(map); let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 1500; i++) {
      const x = (r() - 0.5) * 2600, z = (r() - 0.5) * 2600, got = R.nearest(x, z, true)!; let best = Infinity;
      for (const e of R.edges) for (let k = 1; k < e.pts.length; k++) { const [ax, az] = e.pts[k - 1]!, [bx, bz] = e.pts[k]!, dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - e.hw); }
      expect(got.d).toBeCloseTo(best, 6);
    }
  });
});
