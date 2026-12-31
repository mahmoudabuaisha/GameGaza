import * as THREE from 'three';
import { BRAND } from '../config/brand';
import { cells, type Item } from '../gameplay/cargo';
import type { ItemKind } from '../data/aid';
import type { Tier } from '../core/quality';
import { coarse } from '../world/props';
import { lightShadow, purge } from '../world/build';
import { label, soft } from '../world/textures';
import { FONT } from '../world/world';
import type { Trailer, TrailerId, Vehicle, VehicleId } from '../data/vehicles';
import { driver } from './driver';
import { handlebar, shape, type Shape } from './fleet';
import { cellPos, cockpit, DECK, glass, itemGeometry, matte, paint, WHEEL_R, wheelGeometry } from './models';
import { trailerShape } from './trailers';
import { hitchPoint, type Body } from './physics';

/** مرآة ساكنة تعكس لون السماء فقط، للأجهزة الضعيفة. */
const PLAIN = new THREE.MeshBasicMaterial({ color: 0x9aa7a6 });
/** الشكل المرئي للمركبة والمقطورة والحمولة، منفصل تمامًا عن الفيزياء. */
export class Rig {
  group = new THREE.Group(); truck = new THREE.Group(); trailer = new THREE.Group();
  private soft = new Map<ItemKind, (m: THREE.Mesh) => void>(); private stacks = new Map<ItemKind, THREE.InstancedMesh>(); private laid: { kind: ItemKind; id: number; m: THREE.Matrix4 }[] = [];
  ghost: THREE.Mesh; grid: THREE.Group; private tank = false;
  private wheels: THREE.InstancedMesh; private spin = 0;
  private outside: THREE.Object3D[] = []; private inside: THREE.Object3D[] = [];
  private steering: THREE.Mesh; private shake = 0; private geos = new Map<ItemKind, THREE.BufferGeometry>();
  private mirrors: THREE.Mesh[] = [];
  private mirrorRT: THREE.WebGLRenderTarget | null = null; private mirrorCam = new THREE.PerspectiveCamera(34, 3, 0.3, 220); private mirrorTick = 0;
  private sh: Shape; private cover: THREE.Object3D[] = []; private legs: THREE.Mesh[] = []; private head: THREE.Mesh | null = null;
  /** مقياس اتساع الخطوة عند الحمار، ويهدأ مع الوقوف. */
  private gait = 0;
  constructor(private s: Vehicle, private t: Trailer, ids: { vehicle: VehicleId; trailer: TrailerId }, who: 'man' | 'woman', tier: Tier) {
    const S = (this.sh = shape(ids.vehicle)), P = paint(), Mt = matte(), G = glass(), mesh = (g: THREE.BufferGeometry, mat: THREE.Material) => { const ls = g.attributes.color && g.attributes.position!.count > 3000 ? lightShadow(g, coarse(g, 0.07)) : null, q = new THREE.Mesh(ls?.geometry ?? g, mat); ls?.bind(q); q.castShadow = q.receiveShadow = true; return q; };
    for (const g of S.keep) this.truck.add(mesh(g, S.donkey ? Mt : P)); for (const g of S.hide) { const q = mesh(g, P); this.truck.add(q); this.outside.push(q); }
    if (S.glass) { const gl = new THREE.Mesh(S.glass, G); gl.renderOrder = 5; this.truck.add(gl); this.outside.push(gl); }
    const seat = S.onTrailer ? this.trailer : this.truck, me = mesh(driver(who, BRAND.color), Mt); me.position.set(...S.eye); seat.add(me); this.outside.push(me);
    if (S.donkey) {
      for (const [x, z] of [[0.13, 0], [-0.13, 0], [0.12, 0.92], [-0.12, 0.92]] as const) { const l = mesh(S.donkey.leg, Mt); l.position.set(x, 0.74, z); this.legs.push(l); this.truck.add(l); }
      this.head = mesh(S.donkey.head, Mt); this.head.position.set(0, 1.0, 1.02); this.truck.add(this.head);
    }
    const org = label([{ text: BRAND.sign, size: 120 }, { text: 'الفريق الميداني', size: 46 }], 512, 230, 'rgba(0,0,0,0)', FONT);
    const sticker = (parent: THREE.Object3D, x: number, y: number, z: number, w: number, color: number) => { const m = new THREE.MeshStandardMaterial({ map: org, color, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -3 }); for (const k of [1, -1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.45), m); d.position.set(k * x, y, z); d.rotation.y = (k * Math.PI) / 2; parent.add(d); if (parent === this.truck) this.outside.push(d); } };
    if (S.door) sticker(this.truck, S.door[0], S.door[1], S.door[2], S.door[3], ids.vehicle === 'tuktuk' ? 0xf3f5f0 : BRAND.color);
    this.steering = new THREE.Mesh(S.view === 'open' && ids.vehicle === 'tuktuk' ? handlebar() : cockpit().wheel, Mt); const [ex, ey, ez] = S.eye;
    if (S.view === 'cab') {
      const box = new THREE.Group(); box.position.set(ex - 0.36, ey - 1.44, ez - 1.3); this.truck.add(box); this.inside.push(box);
      const sh = new THREE.Mesh(cockpit().shell, Mt); this.steering.position.set(0.36, 1.1, 1.86); this.steering.rotation.x = 0.42; box.add(sh, this.steering); box.position.x = 0; if (ex > 0.36) box.scale.x = ex / 0.36;
      if (tier.mirrors) this.mirrorRT = new THREE.WebGLRenderTarget(384, 128);
      const mm = this.mirrorRT ? new THREE.MeshBasicMaterial({ map: this.mirrorRT.texture }) : PLAIN, frame = new THREE.MeshStandardMaterial({ color: 0x24211f });
      for (const [x, y, z, w, h, ry, u0, u1] of [[0, 1.55, 1.98, 0.27, 0.08, 0.13, 0, 1], [1.04, 1.24, 2.16, 0.15, 0.2, -0.2, 0.6, 1], [-1.04, 1.24, 2.16, 0.15, 0.2, 0.42, 0, 0.4]] as const) {
        const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv!; for (let i = 0; i < 4; i++) uv.setX(i, u1 - uv.getX(i) * (u1 - u0));
        const p = new THREE.Mesh(g, mm), f = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.03, 0.03), frame); p.position.z = 0.018;
        const o = new THREE.Group(); o.add(f, p); this.mirrors.push(p); o.position.set(x, y, z); o.rotation.y = Math.PI + ry; box.add(o);
      }
    } else if (S.view === 'open') { this.steering.position.set(0, ey - (ids.vehicle === 'tuktuk' ? 0.33 : 0.45), ez + 0.62); this.steering.rotation.x = 0.6; this.steering.castShadow = true; this.truck.add(this.steering); }
    // ---- المقطورة
    const ts = trailerShape(ids.trailer); this.trailer.add(mesh(ts.body, Mt));
    if (ts.cover) { const m = matte(); m.side = THREE.DoubleSide; const c = mesh(ts.cover, m); this.cover.push(c); this.trailer.add(c); }
    if (S.onTrailer) { const seatK = mesh(new THREE.BoxGeometry(1.1, 0.07, 0.42), new THREE.MeshStandardMaterial({ color: 0x9a7850 })); seatK.position.set(0, 0.92, -0.92); const f = mesh(new THREE.BoxGeometry(0.8, 0.32, 0.06), seatK.material as THREE.Material); f.position.set(0, 0.74, -0.92); this.trailer.add(seatK, f); }
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.27), new THREE.MeshStandardMaterial({ map: label([{ text: BRAND.sign, size: 150, color: BRAND.colorCss }], 740, 200, '#f3f5f0', FONT, BRAND.colorCss), roughness: 0.8 }));
    tail.position.set(...ts.tail); tail.rotation.y = Math.PI; this.trailer.add(tail);
    if (ts.side) { const n = this.trailer.children.length; if (ids.trailer === 'cage') { for (const k of [1, -1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.35), tail.material); d.position.set(k * ts.side[0], ts.side[1], -2.9); d.rotation.y = (k * Math.PI) / 2; this.trailer.add(d); } } else sticker(this.trailer, ts.side[0], ts.side[1], -2.9, ts.side[2], ids.trailer === 'insulated' ? BRAND.color : 0xf3f5f0); if (ts.cover && ids.trailer !== 'cage') this.cover.push(...this.trailer.children.slice(n)); }
    this.tank = ids.trailer === 'tank';
    const wl = lightShadow(wheelGeometry(), new THREE.CylinderGeometry(0.36, 0.36, 0.22, 14).rotateZ(Math.PI / 2)); this.wheels = new THREE.InstancedMesh(wl.geometry, Mt, S.wheels.length + 2); wl.bind(this.wheels); this.wheels.castShadow = true; this.wheels.frustumCulled = false;
    const blob = (w: number, l: number, z: number, parent: THREE.Object3D) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: soft(1), color: 0x1a130c, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -70 })); b.rotation.x = -Math.PI / 2; b.position.set(0, 0.06, z); b.renderOrder = -4; parent.add(b); };
    blob(...S.blob, this.truck); blob(3.3, 5.4, -2.9, this.trailer);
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
  private geo(k: ItemKind) { let g = this.geos.get(k); if (!g) { const q = itemGeometry(k), ls = lightShadow(q, coarse(q, 0.1)); this.geos.set(k, (g = ls.geometry)); this.soft.set(k, ls.bind); } return g; }
  cockpit(on: boolean) { for (const o of this.outside) o.visible = !on; for (const o of this.inside) o.visible = on; }
  /** وقت التحميل يُرفع الشادر أو الصندوق حتى تظهر الأرضية. */
  loading(on: boolean) { for (const c of this.cover) c.visible = !on; this.grid.visible = on && !this.tank; }
  private pos(it: Pick<Item, 'kind' | 'x' | 'y' | 'z' | 'rot'>, o: THREE.Object3D) { const c = cells(it), a = cellPos(...c[0]!, it.z), b = cellPos(...c[c.length - 1]!, it.z); o.position.set((a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2); o.rotation.set(0, it.rot ? Math.PI / 2 : 0, 0); }
  private mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  syncCargo(items: Item[]) {
    this.laid = []; const o = new THREE.Object3D();
    if (!this.tank) for (const it of items) if (it.placed) { this.pos(it, o); const w = (1 - it.health) * 0.35; o.rotation.z = Math.sin(it.id * 7) * w; o.rotation.x = Math.cos(it.id * 5) * w * 0.7; o.updateMatrix(); this.laid.push({ kind: it.kind, id: it.id, m: o.matrix.clone() }); }
    this.layCargo();
  }
  /** نسخ كل صنف في InstancedMesh واحد؛ الاهتزاز يرفع الصناديق قليلًا بعد كل خبطة. */
  private layCargo() {
    const n = new Map<ItemKind, number>(), m = new THREE.Matrix4();
    for (const l of this.laid) {
      let s = this.stacks.get(l.kind); if (!s) { s = new THREE.InstancedMesh(this.geo(l.kind), this.mat, 24); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; this.soft.get(l.kind)!(s); this.stacks.set(l.kind, s); this.trailer.add(s); }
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
  /** 0 نشيط … 1 تعبان: ينزل راسه */
  tired = 0; private breath = 0;
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  pose(b: Body, dt: number) {
    const rot = (o: THREE.Object3D, h: number, p: number, r: number) => o.quaternion.setFromEuler(this.e.set(p, h, r, 'YXZ'));
    this.truck.position.set(b.x, 0, b.z); rot(this.truck, b.h, b.pitch, b.roll);
    const [hx, hz] = hitchPoint(b, this.s); this.trailer.position.set(hx, 0, hz); rot(this.trailer, b.th, b.tPitch, b.tRoll);
    this.steering.rotation.z = -b.steer * (this.sh.view === 'open' && this.sh.wheels.length === 3 ? 0.9 : 5.2);
    this.spin += b.v * dt; this.shake *= Math.exp(-5 * dt);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), put = (i: number, x: number, z: number, h: number, ox: number, oz: number, st: number, r = WHEEL_R, w = 1) => { const sn = Math.sin(h), cs = Math.cos(h), k = r / WHEEL_R; m.compose(new THREE.Vector3(x + sn * oz + cs * ox, r, z + cs * oz - sn * ox), q.setFromEuler(this.e.set(this.spin / r, h + st, 0, 'YXZ')), sc.set(w, k, k)); this.wheels.setMatrixAt(i, m); };
    const W = this.sh.wheels; W.forEach((o, i) => put(i, b.x, b.z, b.h, o.x, o.z, o.steer ? b.steer : 0, o.r, o.w));
    for (const k of [0, 1]) put(W.length + k, hx, hz, b.th, k ? -0.98 : 0.98, -this.t.length, 0);
    if (this.head) {
      this.gait += (Math.min(1, Math.abs(b.v) / 2.2) - this.gait) * Math.min(1, dt * 6); const ph = this.spin * 3.1, amp = 0.42 * this.gait;
      this.legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + [0, Math.PI, Math.PI, 0][i]!) * amp; }); this.breath += dt;
      this.head.rotation.set(Math.sin(ph * 2) * 0.05 * this.gait + Math.sin(this.breath * 0.9) * 0.04 + (1 - this.gait) * 0.12 + this.tired * 0.35, b.steer * 0.5 + Math.sin(this.breath * 0.37) * 0.12 * (1 - this.gait), 0); this.truck.position.y = Math.abs(Math.sin(ph)) * 0.02 * this.gait;
    }
    this.wheels.instanceMatrix.needsUpdate = true;
    if (this.shake > 0.02) this.layCargo();
  }
  dropMirrors() { this.mirrorRT?.dispose(); this.mirrorRT = null; for (const m of this.mirrors) m.material = PLAIN; }
  renderMirror(r: THREE.WebGLRenderer, scene: THREE.Scene) {
    if (!this.mirrorRT || this.mirrorTick++ % 2) return;
    this.truck.updateMatrixWorld(); this.mirrorCam.position.copy(this.truck.localToWorld(new THREE.Vector3(0, Math.max(2.35, this.sh.eye[1] + 0.75), 0.2))); this.mirrorCam.quaternion.copy(this.truck.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0, 0))); this.mirrorCam.updateMatrixWorld();
    const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.mirrorRT); r.clear(); r.render(scene, this.mirrorCam); r.setRenderTarget(null); r.shadowMap.autoUpdate = auto;
  }
  /** مكان عين السائق ونقطة النظر. */
  eye(look: number) { const [x, y, z] = this.sh.eye, o = this.sh.onTrailer ? this.trailer : this.truck, reins = this.sh.view === 'reins', p = o.localToWorld(new THREE.Vector3(x, y, z + 0.02)), t = this.truck.localToWorld(new THREE.Vector3(x * 0.85 + look, reins ? 0.95 : y - (this.sh.view === 'open' ? 0.36 : 0.16), z + (reins ? 6 : 4.7))); return { p, t }; }
  /** يحرّر هندسة المركبة القديمة عند التبديل. */
  dispose() { this.mirrorRT?.dispose(); purge(this.group); }
}
