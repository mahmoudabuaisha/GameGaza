import * as THREE from 'three';
import type { TimeOfDay } from '../config/balance';

/** صور حقيقية: خامات وسماء CC0، تُجهَّز بـ tools/photos.py ومصادرها في CREDITS.md. */
const URLS = Object.fromEntries(Object.entries(import.meta.glob<string>('../assets/photo/*.webp', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [k.replace(/^.*\/|\.webp$/g, ''), v]));
const got = new Map<string, HTMLImageElement>(), shared = new Map<string, THREE.Texture>();
const BASE = ['asphalt', 'sand', 'debris', 'plaster', 'concrete', 'dune', 'asphalt-n', 'sand-n', 'dune-n'];
/** ليلة المطر بلا نجوم: غيوم النهار نفسها معتّمة. */
const skyName = (time: TimeOfDay, wet: boolean) => `sky-${time === 'night' && wet ? 'overcast' : time}`;
/** يحمّل خامات العالم وسماء الوقت المطلوب. صورة ناقصة لا توقف اللعبة: يحلّ محلها الرسم المولّد. */
export async function loadPhotos(time: TimeOfDay, wet = false) {
  await Promise.all([...BASE, skyName(time, wet)].filter((n) => !got.has(n) && URLS[n]).map(async (n) => {
    const i = new Image(); i.decoding = 'async'; i.src = URLS[n]!;
    try { await i.decode(); got.set(n, i); } catch { /* يبقى المولّد */ }
  }));
}
export const photo = (n: string) => got.get(n) ?? null;
/** خامة مشتركة بين كل العوالم، فلا تُحرَّر مع العالم القديم. */
export function photoTexture(n: string, srgb: boolean): THREE.Texture | null {
  const i = photo(n); if (!i) return null; let t = shared.get(n);
  if (!t) { t = new THREE.Texture(i); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.userData.shared = true; shared.set(n, t); }
  return t;
}
export function skyTexture(time: TimeOfDay, wet = false) { const n = skyName(time, wet), t = photoTexture(n, true); if (t) { t.userData.day = n !== 'sky-night'; t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } return t; }
