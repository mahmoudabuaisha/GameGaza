import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as arD from '../../src/data/dialogue.ar';
import * as arS from '../../src/data/strings.ar';
const AR = /[\u0600-\u06FF]/;
/** كل النصوص داخل قيمة، مع مسارها. */
function texts(v: unknown, path = ''): [string, string][] {
  if (typeof v === 'string') return [[path, v]];
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, q]) => texts(q, `${path}.${k}`));
  return [];
}
describe('الإنجليزية', () => {
  let m: Record<string, Record<string, unknown>> = {};
  beforeAll(async () => {
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'be-human-aid-lang' ? 'en' : null), setItem: () => {} }); vi.resetModules();
    m = { strings: await import('../../src/data/strings'), dialogue: await import('../../src/data/dialogue'), aid: await import('../../src/data/aid'), vehicles: await import('../../src/data/vehicles'), balance: await import('../../src/config/balance'), diary: await import('../../src/data/diary'), families: await import('../../src/gameplay/distribution') };
  });
  afterAll(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  it('لا حرف عربي ولا نص فارغ في بيانات الواجهة', () => {
    for (const [name, mod] of Object.entries(m)) for (const [k, v] of Object.entries(mod)) if (k !== 'SIGNS') for (const [p, s] of texts(v, `${name}.${k}`)) { expect(AR.test(s), `${p}: ${s}`).toBe(false); expect(s.trim(), p).not.toBe(''); }
  });
  it('كل موقف حواري له جمل بالإنجليزية', () => {
    const en = m.dialogue!.DIALOGUE as Record<string, string[]>;
    for (const k of Object.keys(arD.DIALOGUE)) expect(en[k]?.length, k).toBeGreaterThan(0);
    expect(Object.keys(m.dialogue!.SPEAKERS as object).sort()).toEqual(Object.keys(arD.SPEAKERS).sort());
  });
  it('كل مهمة وخط ومحطة مترجمة، ولافتات العالم تبقى عربية', () => {
    const s = m.strings as unknown as { MISSIONS: Record<string, { title: string }>; LINES: object; STOPS: object; SIGNS: Record<string, string> };
    for (const id of arS.MISSION_IDS) expect(s.MISSIONS[id]?.title, id).toBeTruthy();
    expect(Object.keys(s.LINES)).toEqual(Object.keys(arS.LINES)); expect(Object.keys(s.STOPS).sort()).toEqual(Object.keys(arS.STOPS).sort());
    for (const v of Object.values(s.SIGNS)) expect(AR.test(v)).toBe(true);
  });
});
