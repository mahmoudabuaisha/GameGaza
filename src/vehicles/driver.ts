import * as THREE from 'three';
import { hand, head, tube, type Ring } from '../world/body';
import { Kit } from '../world/build';

/** شخص جالس يقود، والأصل عند العينين. `vest` للفريق فقط، و`legs` لمن لا تخفيه لوحة القيادة. */
export function driver(who: 'man' | 'woman', vest: number | null, shirt = who === 'man' ? 0x4a6076 : 0x6d4a58, cap = true) {
  const k = new Kit(), skin = 0xd0a07c, sh = who === 'man' ? 0.19 : 0.17, pants = 0x3b3f47, bend = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, c: number) => { const d = b.clone().sub(a), l = d.length(), g = tube([[-0.02, r0 * 0.6, r0 * 0.6], [0, r0, r0], [l * 0.5, (r0 + r1) / 2 + 0.002, (r0 + r1) / 2 + 0.002], [l, r1, r1], [l + 0.02, r1 * 0.6, r1 * 0.6]], 8, { fold: (t, y) => 0.003 * Math.sin(t + y * 60) }); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); k.add(g, c, { p: [a.x, a.y, a.z] }); };
  if (who === 'man') head(k, { hy: 0, skin, hair: 0x2a1e17, cover: vest !== null && cap ? 'cap' : 'short', cloth: vest ?? 0xffffff, beard: 0x2a1d16, moustache: 0x2a1d16 });
  else head(k, { hy: 0, skin, hair: 0, female: true, cover: 'hijab', cloth: 0xe0b9a4 });
  const torso: Ring[] = [[-0.78, 0.165, 0.13, 0, -0.03], [-0.62, 0.162, 0.122, 0, -0.03], [-0.43, sh * 0.95, 0.122, 0, -0.015], [-0.34, sh * 1.01, 0.12, 0, -0.01], [-0.265, sh * 1.03, 0.11, 0, -0.008], [-0.212, sh * 0.86, 0.092, 0, -0.01], [-0.178, sh * 0.6, 0.078, 0, -0.012], [-0.15, 0.076, 0.068, 0, -0.014]];
  k.add(tube(torso, 14), shirt);
  if (vest !== null) { k.add(tube(torso.map(([y, a, b, , z]) => [y, a * 1.05 + 0.006, b + 0.012, 0, z] as Ring), 16), vest); for (const y of [-0.6, -0.46]) k.add(tube([[y, 0.182, 0.139, 0, -0.022], [y + 0.042, sh * 0.99 + 0.005, 0.139, 0, -0.018]], 16), 0xd9d8ce); for (const s of [1, -1]) k.box(0.034, 0.2, 0.012, 0xd9d8ce, { p: [s * 0.1, -0.31, 0.112], r: [-0.12, 0, 0] }); }
  for (const s of [1, -1]) {
    const S = new THREE.Vector3(s * (sh + 0.005), -0.245, -0.008), E = new THREE.Vector3(s * (sh + 0.07), -0.49, 0.1), H = new THREE.Vector3(s * 0.165, -0.42, 0.36);
    bend(S, E, 0.057, 0.045, shirt); bend(E, H, 0.045, 0.033, shirt); const h = new Kit(); hand(h, skin, 0, 0, s, 0); k.put(h.build(), { p: [H.x, H.y, H.z], r: [-1.5, 0, s * 0.3] });
    const hip = new THREE.Vector3(s * 0.09, -0.74, 0), knee = new THREE.Vector3(s * 0.12, -0.72, 0.42), foot = new THREE.Vector3(s * 0.11, -1.08, 0.5); bend(hip, knee, 0.088, 0.068, pants); bend(knee, foot, 0.064, 0.05, pants); k.rbox(0.09, 0.08, 0.25, 0.03, 0x38302a, { p: [s * 0.11, -1.13, 0.55] });
  }
  return k.build();
}
