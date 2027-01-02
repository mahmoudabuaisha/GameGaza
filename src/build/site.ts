import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp } from '../core/math';
import { Kit, type Vec3 } from '../world/build';

/** قطعة من بناء: تطلع من الأرض، أو تنزل من فوق، أو تكبر مكانها. */
interface Part { o: THREE.Object3D; t: number; how: 'rise' | 'drop' | 'pop'; y: number; s: THREE.Vector3 }
export class Site {
  parts: Part[] = []; private whole = false;
  constructor(readonly root: THREE.Group) {}
  add(o: THREE.Object3D, t: number, how: Part['how'] = 'rise') { this.root.add(o); this.parts.push({ o, t, how, y: o.position.y, s: o.scale.clone() }); return o; }
  /** 0 أرض فاضية، و1 مكتمل. */
  show(k: number) {
    if (this.whole) return; if (k >= 1) queueMicrotask(() => this.weld());
    for (const p of this.parts) {
      const q = clamp((k - p.t * 0.82) / 0.18, 0, 1), e = 1 - (1 - q) ** 3, b = q < 1 ? 1 + Math.sin(q * Math.PI) * 0.12 : 1; p.o.visible = q > 0;
      if (p.how === 'rise') p.o.scale.set(p.s.x, p.s.y * Math.max(0.001, e), p.s.z); else if (p.how === 'pop') p.o.scale.copy(p.s).multiplyScalar(Math.max(0.001, e * b)); else p.o.position.y = p.y + (1 - e) * 5;
    }
  }
  /** بعد اكتمال البناء تُدمج القطع الثابتة ذات الخامة الواحدة، فيقلّ عدد أوامر الرسم. */
  private weld() {
    if (this.whole || !this.root.parent) return; this.whole = true; this.root.updateMatrixWorld(true); const inv = this.root.matrixWorld.clone().invert(), by = new Map<string, THREE.Mesh[]>();
    for (const { o } of this.parts) for (const m of o instanceof THREE.Mesh ? [o] : o.userData.fixed ? [...o.children] : []) { if (!(m instanceof THREE.Mesh) || m instanceof THREE.InstancedMesh || Array.isArray(m.material) || m.children.length || m.userData.live) continue; const k = [(m.material as THREE.Material).uuid, m.castShadow, !!m.geometry.index, Object.keys(m.geometry.attributes).sort().join()].join('|'), l = by.get(k); if (l) l.push(m); else by.set(k, [m]); }
    for (const l of by.values()) { if (l.length < 2) continue; const gs = l.map((m) => m.geometry.clone().applyMatrix4(inv.clone().multiply(m.matrixWorld))), g = mergeGeometries(gs); gs.forEach((q) => q.dispose()); if (!g) continue; const w = new THREE.Mesh(g, l[0]!.material); w.castShadow = l[0]!.castShadow; w.receiveShadow = l[0]!.receiveShadow; for (const m of l) { m.removeFromParent(); m.geometry.dispose(); } this.root.add(w); }
  }
}
/** أدوات الشارع التي يبني بها البيت والساحة. */
export interface Tools {
  night: boolean; shadows: boolean; plaster: THREE.Material;
  mesh(k: Kit, m?: THREE.Material): THREE.Mesh;
  /** شتلة كاملة: خضرا أو ذبلانة */ tree(x: number, z: number, s: number, ok: boolean): THREE.Group;
}
export const FONT = 'Rakkas, serif';
export const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
/** لوحة على وجه واحد، تضيء بالليل. */
export function sign(map: THREE.Texture, w: number, h: number, night: boolean) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: night ? 0.55 : 0, roughness: 0.7 })); return m; }
export const ring = (n: number, r: number, f: (x: number, z: number, a: number, i: number) => void, from = 0) => { for (let i = 0; i < n; i++) { const a = from + (i / n) * Math.PI * 2; f(Math.cos(a) * r, Math.sin(a) * r, a, i); } };
export type { Vec3 };
