import * as THREE from 'three';
import { pick } from '../core/math';
import { label } from './textures';

/** محطات الحياة اليومية على الطريق: كلها مشاهد عادية يعيشها الناس، ومواقعها خيالية. */
export type LifeKind = 'water' | 'charge' | 'oven' | 'school' | 'move' | 'bags';
export interface Station { kind: LifeKind; s: number; x: number; z: number }
export interface LifeSpot { x: number; z: number; /** اتجاه الوجه نحو الشارع */ h: number }
interface Tools { put: (name: string, x: number, y: number, z: number, h?: number, s?: number, color?: number) => void; person: (look: 'man' | 'woman' | 'elder' | 'elderW' | 'boy' | 'girl', x: number, z: number, h: number, pose?: number) => void; sign: (text: number, p: THREE.Vector3, h: number) => void; smoke: (p: THREE.Vector3) => void; r: () => number }

export const SIGN_TEXT = ['ميّ حلوة للشرب', 'شحن جوالات عالشمس', 'خبز طابون', 'خيمة التعليم'];
export function placeStation(kind: LifeKind, at: LifeSpot, T: Tools) {
  const c = Math.cos(at.h), s = Math.sin(at.h), { r } = T, P = (x: number, z: number): [number, number] => [at.x + x * c + z * s, at.z - x * s + z * c];
  const put = (n: string, x: number, z: number, h = 0, k = 1, col?: number, y = 0) => { const q = P(x, z); T.put(n, q[0], y, q[1], at.h + h, k, col); };
  const man = (look: Parameters<Tools['person']>[0], x: number, z: number, h: number, pose = 0) => { const q = P(x, z); T.person(look, q[0], q[1], at.h + h, pose); };
  const sign = (i: number, x: number, y: number, z: number) => { const q = P(x, z); T.sign(i, new THREE.Vector3(q[0], y, q[1]), at.h); };
  if (kind === 'water') { // الخزان، وصف الجالونات يحجز الدور، والناس واقفة بهدوء
    put('waterpoint', -2.6, 0, 0); sign(0, -2.6, 2.95, 0.98); put('cans', -1.2, 1.7, Math.PI / 2, 1);
    (['woman', 'boy', 'elder', 'girl', 'man', 'woman'] as const).forEach((l, i) => man(l, -1.5 + i * 0.95, 0.75 + (i % 2) * 0.18, -Math.PI / 2 + (r() - 0.5) * 0.7));
    man('man', -3.2, 1.75, Math.PI + 0.2); man('boy', 3.9, 1.9, Math.PI / 2, 3);
  } else if (kind === 'charge') {
    put('charge', 0, 0); sign(1, 0.95, 1.95, 0.05); man('man', 0.8, -0.35, 0.1); man('woman', 0.5, 1.45, Math.PI); man('boy', 1.5, 1.55, Math.PI + 0.3); if (r() < 0.6) man('elder', 2.6, 1.0, -Math.PI / 2 - 0.4);
    for (const x of [0.02, 1.88]) put('lampPost', x, 0.02, 0, 0.75);
  } else if (kind === 'oven') {
    put('oven', 0, 0); const q = P(0, 0); T.smoke(new THREE.Vector3(q[0], 1.05, q[1])); man('elderW', 0.1, 1.55, Math.PI); man('woman', -1.4, 1.25, Math.PI * 0.7); man('girl', -2.2, 0.9, 1.2); if (r() < 0.6) man('boy', 1.9, 1.0, Math.PI / 2 + 0.4, 1); sign(2, -1.3, 1.75, -0.4); for (const x of [-2.2, -0.4]) put('lampPost', x, -0.45, 0, 0.66);
  } else if (kind === 'school') {
    put('school', 0, 0, 0, 1); sign(3, 0, 2.62, 2.62); man('woman', -1.9, 0.6, Math.PI / 2); (['girl', 'boy', 'girl', 'boy', 'girl', 'boy'] as const).forEach((l, i) => man(l, -0.75 + Math.floor(i / 2) * 1.35, (i % 2 ? 0.95 : -0.95) + (r() - 0.5) * 0.5, -Math.PI / 2 + (r() - 0.5) * 0.4));
  } else if (kind === 'move') { // عائلة تجهّز متاعها
    put('luggage', 0, 0, 0.4); put('luggage', 1.8, -0.5, 1.5, 0.85); put('cans', -1.5, 0.2, 0.2, 0.9); man('man', 0.9, 1.1, -2.6); man('woman', -1.1, 0.9, 2.4); man('girl', 2.6, 0.8, -1.2); if (r() < 0.6) man('elder', 3.2, 0.2, -1.6);
  } else { for (let i = 0; i < 3; i++) put('sandbags', -3 + i * 3.1, 0.4 + (i % 2) * 0.2, Math.PI / 2 + (r() - 0.5) * 0.2); put(pick(r, ['shelterA', 'shelterB']), 0, -2.6, 0, 1, 0xffffff); man('man', 1.9, 1.3, Math.PI); man('woman', -2.4, -0.5, 0.4); }
}
/** لافتات بخط اليد في هندسة واحدة وخامة واحدة. */
export function lifeSigns(list: { i: number; p: THREE.Vector3; h: number }[], font: string) {
  if (!list.length) return null; const N = SIGN_TEXT.length, S = 256, c = document.createElement('canvas'); c.width = 1024; c.height = S * N; const g = c.getContext('2d')!;
  SIGN_TEXT.forEach((t, i) => { const l = label([{ text: t, size: 128, color: ['#17506e', '#7a2f1f', '#5a3514', '#1d5a45'][i]! }], 1024, S, ['#e9e4d4', '#efe3c3', '#e6d3ad', '#eceadf'][i]!, font); g.drawImage(l.image as HTMLCanvasElement, 0, i * S); l.dispose(); });
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(120,96,64,${Math.random() * 0.12})`; g.fillRect(Math.random() * 1024, Math.random() * S * N, 6 + Math.random() * 60, 2 + Math.random() * 16); }
  const pos: number[] = [], uv: number[] = [], nor: number[] = [];
  for (const q of list) { const ax = Math.cos(q.h), az = -Math.sin(q.h), w = 1.05, h = 0.26, v = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const; for (const k of [0, 1, 2, 0, 2, 3]) { const [a, b] = v[k]!; pos.push(q.p.x + ax * a * w, q.p.y + b * h, q.p.z + az * a * w); uv.push((a + 1) / 2, 1 - (q.i + (1 - b) / 2) / N); nor.push(Math.sin(q.h), 0, Math.cos(q.h)); } }
  const geo = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', pos, 3], ['uv', uv, 2], ['normal', nor, 3]] as const) geo.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide }));
}
/** دخان أفران الحطب: نقاط صاعدة يحرّكها الـ shader. */
export function smokePlumes(at: THREE.Vector3[], night: boolean) {
  if (!at.length) return null; const n = 16, pos: number[] = [], k: number[] = []; for (const p of at) for (let i = 0; i < n; i++) { pos.push(p.x, p.y, p.z); k.push(i / n + Math.random() * 0.04, Math.random() * 6.28); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 2));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(night ? 0x39404c : 0xb9b3a8) } },
    vertexShader: 'attribute vec2 k; uniform float t; varying float a; void main(){ float l=fract(k.x+t*.11); vec3 p=position; p.y+=l*4.6; p.x+=l*l*2.1+sin(k.y+l*5.)*.22*l; p.z+=cos(k.y+l*4.)*.25*l; vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; a=smoothstep(0.,.1,l)*(1.-l)*.34; gl_PointSize=min(220.,(.35+l*2.1)*620./-v.z); }',
    fragmentShader: 'uniform vec3 c; varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c,a*smoothstep(1.,.1,d)); if(gl_FragColor.a<.004) discard;\n#include <colorspace_fragment>\n}' });
  const s = new THREE.Points(g, m); s.frustumCulled = false; s.renderOrder = 20; return s;
}
