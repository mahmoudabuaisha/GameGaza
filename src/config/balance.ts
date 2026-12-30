import type { Difficulty } from '../core/save';
/** أرقام اللعب القابلة للضبط، بعيدًا عن الكود. */
export const BALANCE = {
  zone: { along: 7.5, across: 3.6, speed: 0.6 },
  trust: { nearMiss: -9, crash: -6, wall: -2, correct: 1.5 },
  supplementaryTrip: 25, // ثوانٍ تُضاف عن كل صنف تالف: رحلة تكميلية تعوّض العائلة
  pedestrian: { look: 1.7, reach: 5 },
  spillHold: 3.2,
} as const;
export const DIFFICULTY: Record<Difficulty, { timed: boolean; damage: number; card: number; name: string; note: string }> = {
  calm: { timed: false, damage: 0.6, card: 0, name: 'هادي', note: 'بدون وقت، والحمولة بتتحمّل أكثر' },
  normal: { timed: true, damage: 1, card: 9, name: 'عادي', note: 'وقت مريح وضرر عادي' },
  expert: { timed: true, damage: 1.45, card: 6, name: 'خبير', note: 'الحفر ما بترحم، والدور سريع' },
};
export const LIGHT = {
  morning: { sun: [-0.62, 0.5, 0.45], sunColor: 0xffe0b0, sun_i: 3.5, skyTop: 0x6f9fc4, skyLow: 0xe9d9bd, fog: 0xdccdb2, fogD: 0.0052, hemi: 0xc9d8e6, ground: 0xb09a78, hemi_i: 1.05, exposure: 0.92 },
} as const;
