import { t } from '../core/lang';
import type { Difficulty } from '../core/save';
/** أرقام اللعب القابلة للضبط، بعيدًا عن الكود. */
export const BALANCE = {
  zone: { along: 7.5, across: 3.6, speed: 0.6 },
  trust: { nearMiss: -9, crash: -6, wall: -2, correct: 1.5 },
  supplementaryTrip: { trip: 45, item: 5 }, // ثوانٍ: رحلة واحدة يوصلها حمّودة، ووقت تجهيز كل صنف
  pedestrian: { look: 1.7, reach: 5 },
  medal: 15, // نقاط كل لمسة كابتن أول مرة
  spillHold: 3.2,
  heatLoss: 0.42, // درجة من 100 كل ثانية في مقطورة مكشوفة
  donkey: { tire: 0.34, rest: 2.2, drink: 45, slow: 35 }, // تعب الحمار نعناع وراحته
  unlockLine: 4, // نجوم الخط اللازمة لفتح الخط الذي بعده، من تسع
  surface: [0, 0.1, 0.26], mud: 0.8, // طراوة الأرض: إسفلت، تراب، رمل، ثم الطين
  /** السولار: مدى الخزان نسبة إلى الرحلة، واستهلاك الهدوء والعجلة، وسرعة «الماشي عالريحة». والشبكة: ثواني القطع والرجوع. */
  fuel: { reach: 1.12, calm: 0.72, rush: 0.75, limp: 4.6, off: 16, on: 11 },
  rain: { grip: 0.86, brake: 0.86, soak: 0.1 },
  convoy: { gap: 24, max: 9 },
} as const;
export const DIFFICULTY: Record<Difficulty, { timed: boolean; damage: number; card: number; name: string; note: string }> = {
  calm: { timed: false, damage: 0.6, card: 0, name: t('هادي', 'Calm'), note: t('بدون وقت، والحمولة بتتحمّل أكثر', 'No clock, and the load forgives more') },
  normal: { timed: true, damage: 1, card: 9, name: t('عادي', 'Normal'), note: t('وقت مريح وضرر عادي', 'Comfortable time, normal damage') },
  expert: { timed: true, damage: 1.45, card: 6, name: t('خبير', 'Expert'), note: t('الحفر ما بترحم، والدور سريع', 'Merciless potholes and a quick line') },
};
export interface Light { sun: readonly [number, number, number]; sunColor: number; sun_i: number; skyTop: number; skyLow: number; fog: number; fogD: number; hemi: number; ground: number; hemi_i: number; exposure: number; /** غيوم 0..1، ونجوم وأضواء ليلية */ cover?: number; night?: boolean }
export type TimeOfDay = 'dawn' | 'morning' | 'noon' | 'sunset' | 'night' | 'overcast';
export const LIGHT: Record<TimeOfDay, Light> = {
  dawn: { sun: [0.8, 0.2, 0.34], sunColor: 0xffc3a0, sun_i: 2.7, skyTop: 0x6b86b4, skyLow: 0xf3c9b4, fog: 0xc9bcc4, fogD: 0.0062, hemi: 0xb8c4e0, ground: 0x9a8a84, hemi_i: 1.15, exposure: 0.95 },
  morning: { sun: [-0.62, 0.5, 0.45], sunColor: 0xffe0b0, sun_i: 3.5, skyTop: 0x6f9fc4, skyLow: 0xe9d9bd, fog: 0xdccdb2, fogD: 0.0052, hemi: 0xc9d8e6, ground: 0xb09a78, hemi_i: 1.05, exposure: 0.92 },
  noon: { sun: [0.35, 0.86, 0.36], sunColor: 0xfff1d6, sun_i: 3.7, skyTop: 0x5f97c8, skyLow: 0xe6e0cf, fog: 0xdcd6c4, fogD: 0.0046, hemi: 0xd2e0ea, ground: 0xb8a482, hemi_i: 1.15, exposure: 0.88 },
  sunset: { sun: [-0.86, 0.24, -0.3], sunColor: 0xffa765, sun_i: 3.6, skyTop: 0x566a96, skyLow: 0xf3b684, fog: 0xdba983, fogD: 0.0054, hemi: 0xb9b4cc, ground: 0xa07a5c, hemi_i: 1.0, exposure: 0.95 },
  night: { sun: [-0.4, 0.66, 0.5], sunColor: 0x9db8ee, sun_i: 1.25, skyTop: 0x0b1530, skyLow: 0x26345a, fog: 0x1c2742, fogD: 0.0068, hemi: 0x5570a8, ground: 0x2e2c38, hemi_i: 1.35, exposure: 1.36, night: true },
  overcast: { sun: [0.3, 0.8, 0.4], sunColor: 0xd9e2ea, sun_i: 1.15, skyTop: 0x76838e, skyLow: 0xb9c0c2, fog: 0xa5adb0, fogD: 0.0086, hemi: 0xc3ced6, ground: 0x8a8174, hemi_i: 1.7, exposure: 0.95, cover: 1 },
};
