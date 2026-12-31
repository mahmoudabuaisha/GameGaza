import { reaches } from '../../src/world/buildings';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fresh, migrate } from '../../src/core/save';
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
