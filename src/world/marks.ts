import * as THREE from 'three';
import { soft } from './textures';

/** آثار الفرملة على الأرض: مقاطع قصيرة في حلقة ثابتة، الأقدم يُستبدل. */
export class Marks {
  mesh: THREE.InstancedMesh; private i = 0; private last: ([number, number] | null)[] = [];
  constructor(private n: number) {
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x14110f, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -72 }), n); this.mesh.frustumCulled = false; this.mesh.renderOrder = -3; this.mesh.count = 0;
  }
  /** عجلة رقم w عند x,z. إذا رفعت الفرامل ينقطع الخط. */
  lay(w: number, x: number, z: number, on: boolean) {
    const p = this.last[w]; if (!on) { this.last[w] = null; return; } if (!p) { this.last[w] = [x, z]; return; }
    const dx = x - p[0], dz = z - p[1], d = Math.hypot(dx, dz); if (d < 0.32) return; this.last[w] = [x, z]; if (d > 1.5) return;
    this.mesh.setMatrixAt(this.i, new THREE.Matrix4().compose(new THREE.Vector3(x - dx / 2, 0.045, z - dz / 2), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dx, dz)), new THREE.Vector3(0.17, 1, d * 1.08)));
    this.i = (this.i + 1) % this.n; this.mesh.count = Math.min(this.n, this.mesh.count + 1); this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.i = this.mesh.count = 0; this.last = []; }
}
/** ضوء فرامل وغمّازات ومصابيح ليل: بقع مضيئة في رسمة واحدة، ويلتقطها التوهّج. */
export class Lamps {
  mesh: THREE.InstancedMesh; private i = 0; private m = new THREE.Matrix4(); private s = new THREE.Vector3(); private p = new THREE.Vector3(); private c = new THREE.Color();
  constructor(private n = 72) {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft(1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.setColorAt(0, new THREE.Color()); this.mesh.count = 0;
  }
  begin() { this.i = 0; }
  add(x: number, y: number, z: number, size: number, color: number, power: number, face: THREE.Quaternion) { if (this.i >= this.n) return; this.mesh.setMatrixAt(this.i, this.m.compose(this.p.set(x, y, z), face, this.s.setScalar(size))); this.mesh.setColorAt(this.i++, this.c.set(color).multiplyScalar(power)); }
  end() { this.mesh.count = this.i; this.mesh.visible = this.i > 0; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; }
}
