import * as THREE from 'three';
import { BRAND } from '../config/brand';
import { cells, type Item } from '../gameplay/cargo';
import type { ItemKind } from '../data/aid';
import type { Tier } from '../core/quality';
import { label, soft } from '../world/textures';
import { FONT } from '../world/world';
import { cellPos, cockpit, DECK, glass, itemGeometry, matte, paint, pickup, trailer, WHEEL_R, wheelGeometry } from './models';
import { hitchPoint, type Body, type TrailerSpec, type VehicleSpec } from './physics';

/** مرآة ساكنة تعكس لون السماء فقط، للأجهزة الضعيفة. */
const PLAIN = new THREE.MeshBasicMaterial({ color: 0x9aa7a6 });
/** الشكل المرئي للمركبة والمقطورة والحمولة، منفصل تمامًا عن الفيزياء. */
export class Rig {
  group = new THREE.Group(); truck = new THREE.Group(); trailer = new THREE.Group();
  private stacks = new Map<ItemKind, THREE.InstancedMesh>(); private laid: { kind: ItemKind; id: number; m: THREE.Matrix4 }[] = [];
  ghost: THREE.Mesh; grid: THREE.Group;
  private wheels: THREE.InstancedMesh; private spin = 0;
  private outside: THREE.Object3D[] = []; private inside: THREE.Object3D[] = [];
  private steering: THREE.Mesh; private shake = 0; private geos = new Map<ItemKind, THREE.BufferGeometry>();
  private mirrors: THREE.Mesh[] = [];
  private mirrorRT: THREE.WebGLRenderTarget | null = null; private mirrorCam = new THREE.PerspectiveCamera(34, 3, 0.3, 220); private mirrorTick = 0;
  constructor(private s: VehicleSpec, private t: TrailerSpec, tier: Tier) {
    const m = pickup(), P = paint(), Mt = matte(), G = glass(), mesh = (g: THREE.BufferGeometry, mat: THREE.Material) => { const q = new THREE.Mesh(g, mat); q.castShadow = q.receiveShadow = true; return q; };
    const body = mesh(m.body, P), top = mesh(m.top, P), gl = new THREE.Mesh(m.glass, G), cab = mesh(m.cabin, Mt); gl.renderOrder = 5;
    this.truck.add(body, top, gl, cab); this.outside.push(top, gl, cab);
    const door = label([{ text: BRAND.org, size: 120 }, { text: 'الفريق الميداني', size: 46 }], 512, 230, 'rgba(0,0,0,0)', FONT);
    for (const k of [1, -1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.41), new THREE.MeshStandardMaterial({ map: door, color: BRAND.color, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -3 })); d.position.set(k * 0.936, 0.75, 1.6); d.rotation.y = (k * Math.PI) / 2; this.truck.add(d); }
    const c = cockpit(), sh = new THREE.Mesh(c.shell, Mt); this.steering = new THREE.Mesh(c.wheel, Mt); this.steering.position.set(0.36, 1.1, 1.86); this.steering.rotation.x = 0.42;
    this.inside.push(sh, this.steering);
    if (tier.mirrors) this.mirrorRT = new THREE.WebGLRenderTarget(384, 128);
    const mm = this.mirrorRT ? new THREE.MeshBasicMaterial({ map: this.mirrorRT.texture }) : PLAIN;
    const frame = new THREE.MeshStandardMaterial({ color: 0x24211f });
    for (const [x, y, z, w, h, ry, u0, u1] of [[0, 1.55, 1.98, 0.27, 0.08, 0.13, 0, 1], [1.04, 1.24, 2.16, 0.15, 0.2, -0.2, 0.6, 1], [-1.04, 1.24, 2.16, 0.15, 0.2, 0.42, 0, 0.4]] as const) {
      const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv!; for (let i = 0; i < 4; i++) uv.setX(i, u1 - uv.getX(i) * (u1 - u0));
      const p = new THREE.Mesh(g, mm), f = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.03, 0.03), frame); p.position.z = 0.018;
      const o = new THREE.Group(); o.add(f, p); this.mirrors.push(p); o.position.set(x, y, z); o.rotation.y = Math.PI + ry; this.inside.push(o);
    }
    this.truck.add(...this.inside);
    const tr = mesh(trailer(), Mt); this.trailer.add(tr);
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.27), new THREE.MeshStandardMaterial({ map: label([{ text: BRAND.org, size: 150, color: BRAND.colorCss }], 740, 200, '#f3f5f0', FONT, BRAND.colorCss), roughness: 0.8 }));
    (tail.material.map as THREE.Texture).needsUpdate = true; tail.position.set(0.42, DECK.y + 0.23, DECK.front - 5 * DECK.cellL - 0.145); tail.rotation.y = Math.PI; this.trailer.add(tail);
    this.wheels = new THREE.InstancedMesh(wheelGeometry(), Mt, 6); this.wheels.castShadow = true; this.wheels.frustumCulled = false;
    const blob = (w: number, l: number, z: number, parent: THREE.Object3D) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: soft(1), color: 0x1a130c, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -70 })); b.rotation.x = -Math.PI / 2; b.position.set(0, 0.06, z); b.renderOrder = -4; parent.add(b); };
    blob(3.3, 7.2, 1.4, this.truck); blob(3.3, 5.4, -2.9, this.trailer);
    // شبكة التحميل
    this.grid = new THREE.Group(); const line = new THREE.LineBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.95 });
    const pts: THREE.Vector3[] = []; const y = DECK.y + 0.012, x0 = 1.5 * DECK.cellW, z0 = DECK.front - 0.06;
    for (let i = 0; i <= 3; i++) pts.push(new THREE.Vector3(x0 - i * DECK.cellW, y, z0), new THREE.Vector3(x0 - i * DECK.cellW, y, z0 - 5 * DECK.cellL));
    for (let i = 0; i <= 5; i++) pts.push(new THREE.Vector3(x0, y, z0 - i * DECK.cellL), new THREE.Vector3(-x0, y, z0 - i * DECK.cellL));
    this.grid.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), line)); this.grid.visible = false; this.trailer.add(this.grid);
    this.ghost = new THREE.Mesh(this.geo('basket'), new THREE.MeshBasicMaterial({ color: 0x8ff0b0, transparent: true, opacity: 0.55, depthWrite: false })); this.ghost.visible = false; this.trailer.add(this.ghost);
    this.group.add(this.truck, this.trailer, this.wheels);
    this.cockpit(false);
  }
  private geo(k: ItemKind) { let g = this.geos.get(k); if (!g) this.geos.set(k, (g = itemGeometry(k))); return g; }
  cockpit(on: boolean) { for (const o of this.outside) o.visible = !on; for (const o of this.inside) o.visible = on; }
  private pos(it: Pick<Item, 'kind' | 'x' | 'y' | 'z' | 'rot'>, o: THREE.Object3D) { const c = cells(it), a = cellPos(...c[0]!, it.z), b = cellPos(...c[c.length - 1]!, it.z); o.position.set((a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2); o.rotation.set(0, it.rot ? Math.PI / 2 : 0, 0); }
  private mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  syncCargo(items: Item[]) {
    this.laid = []; const o = new THREE.Object3D();
    for (const it of items) if (it.placed) { this.pos(it, o); const w = (1 - it.health) * 0.35; o.rotation.z = Math.sin(it.id * 7) * w; o.rotation.x = Math.cos(it.id * 5) * w * 0.7; o.updateMatrix(); this.laid.push({ kind: it.kind, id: it.id, m: o.matrix.clone() }); }
    this.layCargo();
  }
  /** نسخ كل صنف في InstancedMesh واحد؛ الاهتزاز يرفع الصناديق قليلًا بعد كل خبطة. */
  private layCargo() {
    const n = new Map<ItemKind, number>(), m = new THREE.Matrix4();
    for (const l of this.laid) {
      let s = this.stacks.get(l.kind); if (!s) { s = new THREE.InstancedMesh(this.geo(l.kind), this.mat, 24); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; this.stacks.set(l.kind, s); this.trailer.add(s); }
      const i = n.get(l.kind) ?? 0; n.set(l.kind, i + 1); m.copy(l.m); if (this.shake > 0.02) m.elements[13]! += Math.abs(Math.sin(this.spin * 9 + l.id * 2)) * this.shake * 0.09; s.setMatrixAt(i, m);
    }
    for (const [k, s] of this.stacks) { s.count = n.get(k) ?? 0; s.visible = s.count > 0; s.instanceMatrix.needsUpdate = true; s.boundingSphere = null; }
  }
  pick(ray: THREE.Raycaster): { item: number; point: THREE.Vector3 } | null {
    const h = ray.intersectObjects([...this.stacks.values()].filter((s) => s.visible), false)[0]; if (!h) return null;
    const kind = [...this.stacks].find(([, s]) => s === h.object)![0]; return { item: this.laid.filter((l) => l.kind === kind)[h.instanceId!]!.id, point: h.point.clone() };
  }
  showGhost(it: Item | null, x = 0, y = 0, z = 0, rot = false, ok = true) {
    this.ghost.visible = !!it; if (!it) return;
    this.ghost.geometry = this.geo(it.kind); this.pos({ kind: it.kind, x, y, z, rot }, this.ghost); (this.ghost.material as THREE.MeshBasicMaterial).color.set(ok ? 0x8ff0b0 : 0xff6a5a);
  }
  jolt(f: number) { this.shake = Math.min(1, this.shake + f); }
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  pose(b: Body, dt: number) {
    const rot = (o: THREE.Object3D, h: number, p: number, r: number) => o.quaternion.setFromEuler(this.e.set(p, h, r, 'YXZ'));
    this.truck.position.set(b.x, 0, b.z); rot(this.truck, b.h, b.pitch, b.roll);
    const [hx, hz] = hitchPoint(b, this.s); this.trailer.position.set(hx, 0, hz); rot(this.trailer, b.th, b.tPitch, b.tRoll);
    this.steering.rotation.z = -b.steer * 5.2;
    this.spin += (b.v * dt) / WHEEL_R; this.shake *= Math.exp(-5 * dt);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), put = (i: number, x: number, z: number, h: number, ox: number, oz: number, st: number) => { const sn = Math.sin(h), cs = Math.cos(h); m.compose(new THREE.Vector3(x + sn * oz + cs * ox, WHEEL_R, z + cs * oz - sn * ox), q.setFromEuler(this.e.set(this.spin, h + st, 0, 'YXZ')), one); this.wheels.setMatrixAt(i, m); };
    for (const k of [0, 1]) { const o = k ? -0.82 : 0.82; put(k, b.x, b.z, b.h, o, 0, 0); put(2 + k, b.x, b.z, b.h, o, this.s.wheelbase, b.steer); put(4 + k, hx, hz, b.th, k ? -0.98 : 0.98, -this.t.length, 0); }
    this.wheels.instanceMatrix.needsUpdate = true;
    if (this.shake > 0.02) this.layCargo();
  }
  dropMirrors() { this.mirrorRT?.dispose(); this.mirrorRT = null; for (const m of this.mirrors) m.material = PLAIN; }
  renderMirror(r: THREE.WebGLRenderer, scene: THREE.Scene) {
    if (!this.mirrorRT || this.mirrorTick++ % 2) return;
    this.truck.updateMatrixWorld(); this.mirrorCam.position.copy(this.truck.localToWorld(new THREE.Vector3(0, 2.35, 0.2))); this.mirrorCam.quaternion.copy(this.truck.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0, 0))); this.mirrorCam.updateMatrixWorld();
    const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.mirrorRT); r.clear(); r.render(scene, this.mirrorCam); r.setRenderTarget(null); r.shadowMap.autoUpdate = auto;
  }
  eye(look: number) { const p = this.truck.localToWorld(new THREE.Vector3(0.36, 1.44, 1.3)), t = this.truck.localToWorld(new THREE.Vector3(0.3 + look, 1.28, 6)); return { p, t }; }
}
