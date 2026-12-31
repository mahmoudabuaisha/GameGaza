import type { Difficulty } from '../core/save';
/** أرقام اللعب القابلة للضبط، بعيدًا عن الكود. */
export const BALANCE = {
  zone: { along: 7.5, across: 3.6, speed: 0.6 },
  trust: { nearMiss: -9, crash: -6, wall: -2, correct: 1.5 },
  supplementaryTrip: 25, // ثوانٍ تُضاف عن كل صنف تالف: رحلة تكميلية تعوّض العائلة
  pedestrian: { look: 1.7, reach: 5 },
  spillHold: 3.2,
  heatLoss: 0.42, // درجة من 100 كل ثانية في مقطورة مكشوفة
  donkey: { tire: 0.34, rest: 2.2, drink: 45, slow: 35 }, // تعب الحمار نعناع وراحته
  unlockLine: 4,
} as const;
export const DIFFICULTY: Record<Difficulty, { timed: boolean; damage: number; card: number; name: string; note: string }> = {
  calm: { timed: false, damage: 0.6, card: 0, name: 'هادي', note: 'بدون وقت، والحمولة بتتحمّل أكثر' },
  normal: { timed: true, damage: 1, card: 9, name: 'عادي', note: 'وقت مريح وضرر عادي' },
  expert: { timed: true, damage: 1.45, card: 6, name: 'خبير', note: 'الحفر ما بترحم، والدور سريع' },
};
export const LIGHT = {
  morning: { sun: [-0.62, 0.5, 0.45], sunColor: 0xffe0b0, sun_i: 3.5, skyTop: 0x6f9fc4, skyLow: 0xe9d9bd, fog: 0xdccdb2, fogD: 0.0052, hemi: 0xc9d8e6, ground: 0xb09a78, hemi_i: 1.05, exposure: 0.92 },
  noon: { sun: [0.35, 0.86, 0.36], sunColor: 0xfff1d6, sun_i: 3.7, skyTop: 0x5f97c8, skyLow: 0xe6e0cf, fog: 0xdcd6c4, fogD: 0.0046, hemi: 0xd2e0ea, ground: 0xb8a482, hemi_i: 1.15, exposure: 0.88 },
  sunset: { sun: [-0.86, 0.24, -0.3], sunColor: 0xffa765, sun_i: 3.6, skyTop: 0x566a96, skyLow: 0xf3b684, fog: 0xdba983, fogD: 0.0054, hemi: 0xb9b4cc, ground: 0xa07a5c, hemi_i: 1.0, exposure: 0.95 },
} as const;
