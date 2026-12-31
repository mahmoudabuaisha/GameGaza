/** طابع كل خط: كل ما يميّز شكله عن غيره أرقام هنا، والكود يقرؤها فقط. */
export type LineId = 'rimal' | 'shati' | 'nasr' | 'shujaiya' | 'jabalia' | 'nuseirat' | 'zawaida' | 'deir' | 'khan' | 'mawasi';
export interface Theme {
  /** نسبة المباني المهدومة والمكشوفة الأعمدة */ ruin: number; bare: number;
  /** نسبة المباني التي فقدت زاوية وانكشفت غرفها */ torn: number;
  /** أقل عدد طوابق، ومدى الزيادة */ floors: [number, number];
  /** كثافة المباني البعيدة في الأفق 0..1 */ far: number;
  /** احتمالات أدوات الرصيف */ stalls: number; parked: number; heaps: number; trees: number;
  /** الأراضي الخالية: نسبة الخيام ثم الحقول، وكثافة النخيل */ tents: number; fields: number; palms: number;
  /** صبغة الرمل، وألوان الواجهات */ sand: number; tones: 'city' | 'camp' | 'old' | 'rural';
  /** نسبة الأراضي المسوّرة على الشارع */ walls: number;
  /** أعمدة كهرباء وأسلاك */ poles: boolean;
  /** صوت المكان */ hum: 'city' | 'sea' | 'market' | 'farm';
}
const base: Theme = { ruin: 0.14, bare: 0.1, torn: 0.24, floors: [2, 4], far: 0.8, stalls: 0.08, parked: 0.09, heaps: 0.04, trees: 0.12, tents: 0.42, fields: 0, palms: 0.2, sand: 0xffffff, tones: 'city', walls: 0.42, poles: true, hum: 'city' };
export const THEMES: Record<LineId, Theme> = {
  rimal: base,
  shati: { ...base, ruin: 0.16, torn: 0.2, floors: [1, 3], stalls: 0.07, parked: 0.04, heaps: 0.05, trees: 0.03, tents: 0.35, palms: 0.12, sand: 0xfff3dc, tones: 'camp', hum: 'sea' },
  nasr: { ...base, ruin: 0.12, floors: [3, 5], stalls: 0.2, parked: 0.15, trees: 0.1, tents: 0.3, hum: 'market' },
  shujaiya: { ...base, ruin: 0.4, bare: 0.16, torn: 0.28, floors: [1, 4], far: 0.6, heaps: 0.2, trees: 0.05, parked: 0.05, tents: 0.5, palms: 0.06, sand: 0xefe4d6, tones: 'old' },
  jabalia: { ...base, ruin: 0.36, bare: 0.14, torn: 0.3, floors: [1, 3], heaps: 0.14, trees: 0.03, parked: 0.05, tents: 0.55, palms: 0.05, sand: 0xe9e2d8, tones: 'camp' },
  nuseirat: { ...base, ruin: 0.1, torn: 0.16, floors: [2, 3], stalls: 0.34, parked: 0.05, trees: 0.06, tents: 0.35, tones: 'camp', hum: 'market' },
  zawaida: { ...base, ruin: 0.08, bare: 0.08, torn: 0.12, floors: [1, 2], far: 0.12, walls: 0.25, stalls: 0.03, parked: 0.04, heaps: 0.02, trees: 0.16, tents: 0.08, fields: 0.6, palms: 0.12, sand: 0xe0c8a4, tones: 'rural', hum: 'farm' },
  deir: { ...base, ruin: 0.07, torn: 0.12, floors: [1, 4], far: 0.4, walls: 0.35, trees: 0.08, tents: 0.22, fields: 0.12, palms: 0.62, sand: 0xfff0d8, tones: 'rural', hum: 'sea' },
  khan: { ...base, ruin: 0.32, bare: 0.15, torn: 0.3, floors: [2, 4], stalls: 0.12, heaps: 0.1, tents: 0.45, palms: 0.1, sand: 0xf3e2c4, tones: 'old', hum: 'market' },
  mawasi: { ...base, ruin: 0.03, bare: 0.05, torn: 0.1, floors: [1, 1], far: 0, walls: 0.04, stalls: 0.06, parked: 0.03, heaps: 0.01, trees: 0.02, tents: 0.8, fields: 0.06, palms: 0.12, sand: 0xffeccb, tones: 'camp', poles: false, hum: 'sea' },
};
export const LINE_IDS = Object.keys(THEMES) as LineId[];
