import * as THREE from 'three';
import { BALANCE, DIFFICULTY, LIGHT } from '../config/balance';
import type { Sound } from '../core/audio';
import { Input } from '../core/input';
import { clamp, damp, lerp, rng, wrap } from '../core/math';
import { chooseTier, Governor, type Tier } from '../core/quality';
import { writeSave, type Save } from '../core/save';
import type { ItemKind, ParcelKind } from '../data/aid';
import { DIALOGUE, type Cue, type Speaker } from '../data/dialogue.ar';
import { TRAILERS, VEHICLES } from '../data/vehicles';
import type { UI } from '../ui/ui';
import { hitchPoint, hitPotholes, local, newBody, STEP, stepBody, trailerAxle, type Body, type Load } from '../vehicles/physics';
import { Rig } from '../vehicles/rig';
import type { Person } from '../world/people';
import { Path, type MapData } from '../world/roads';
import { soft } from '../world/textures';
import { makeSky, World, type LevelData, type Site } from '../world/world';
import { autoArrange, canLift, condition, damage, dropLayer, GRID, type Item, loadOf, makeItems, place, spoiled } from './cargo';
import { families, type Family } from './distribution';
import { score, type Score } from './scoring';
import { Traffic } from './traffic';
import { cellPos, DECK } from '../vehicles/models';

export type State = 'menu' | 'paper' | 'loading' | 'drive' | 'serve' | 'report';
export interface Report extends Score { spoiled: number; seconds: number; served: number; correct: number }
const V = VEHICLES.pickup, T = TRAILERS.open;

export class Game {
  state: State = 'menu'; paused = false;
  items: Item[] = []; selected: Item | null = null; rot = false;
  trust = 100; seconds = 0; served = 0; correct = 0; leg = 0;
  body: Body = newBody(0, 0, 0); private prev: Body = this.body;
  input = new Input();
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(56, 1, 0.12, 620);
  world!: World; rig!: Rig; private traffic!: Traffic;
  nav!: Path; navS = 0; private pathS = 0; private offT = 0;
  cockpitView = false; private tier: Tier; private gov: Governor;
  private load: Load = { mass: 0, front: 0, side: 0, cg: 0.7 };
  private abu!: Person; private acc = 0; private camP = new THREE.Vector3(); private camT = new THREE.Vector3(); private camInit = false; private look = 0;
  private cues = new Map<Cue, number>(); private cueT = 0; private last = new Map<Cue, number>(); private stillT = 0; private halfSaid = false; private parkSaid = false;
  private hold = 0; private spillT = 0; private missed = new Set<Person>(); autoBrake = false; private hornT = 0; private hornWas = false; private jackT = 0;
  private q: { fam: Family; p: Person }[] = []; private leaving: { p: Person; t: number }[] = []; private cardT = 0; private lockT = 0; private fetch = 0;
  private dust!: THREE.InstancedMesh; private puffs: { x: number; y: number; z: number; t: number; s: number; vx: number; vz: number }[] = []; private puffI = 0;
  private chev!: THREE.InstancedMesh; private site: Site | null = null;
  private menuT = 0; private lost = false; private frames = 0;

  constructor(private canvas: HTMLCanvasElement, private map: MapData, readonly level: LevelData, readonly save: Save, private ui: UI, readonly sound: Sound) {
    this.tier = chooseTier(save.settings.quality);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.tier.aa, powerPreference: 'high-performance' });
    const r = this.renderer; r.shadowMap.enabled = this.tier.shadow > 0; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = LIGHT[level.timeOfDay].exposure;
    this.gov = new Governor(matchMedia('(pointer: coarse)').matches ? 27 : 40, (n) => {
      if (n === 1) { this.tier = { ...this.tier, pixel: 1 }; this.resize(); }
      if (n === 2) { r.shadowMap.enabled = false; this.world.sun.castShadow = false; }
      if (n === 3) { this.tier = { ...this.tier, pixel: 0.75, range: 0.6, mirrors: false }; this.rig.dropMirrors(); this.resize(); }
    });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; ui.fatal('lost'); });
    this.input.onAction = (a) => { if (a === 'pause') this.togglePause(); else if (this.state === 'drive' && !this.paused) { if (a === 'camera') this.toggleCamera(); else this.recover(); } };
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'drive' && !this.paused) this.togglePause(); });
    this.picking();
  }

  build() {
    const L = LIGHT[this.level.timeOfDay], sc = this.scene;
    sc.fog = new THREE.FogExp2(L.fog, L.fogD);
    this.world = new World(this.map, this.level, this.tier); sc.add(this.world.group);
    const pm = new THREE.PMREMGenerator(this.renderer), es = new THREE.Scene(); es.add(makeSky(this.world.sun.userData.dir as THREE.Vector3, L.skyTop, L.skyLow, L.fog));
    const gnd = new THREE.Mesh(new THREE.CircleGeometry(50, 24), new THREE.MeshBasicMaterial({ color: 0x9c8767 })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -3; es.add(gnd);
    sc.environment = pm.fromScene(es, 0.02, 0.1, 100).texture; sc.environmentIntensity = 0.45; pm.dispose();
    this.rig = new Rig(V, T, this.tier); sc.add(this.rig.group);
    this.traffic = new Traffic(this.world, this.level.traffic, this.tier.shadow > 0); sc.add(this.traffic.group);
    this.abu = this.world.crowd.add(rng(3), 'abuAbed', 0, 0); this.abu.scale = 1; this.abu.dye.set(0x7b8a63);
    // غبار العجلات
    const n = this.tier.dust; this.dust = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft(0.5), color: 0xcdb48c, transparent: true, opacity: 0.42, depthWrite: false }), n); this.dust.frustumCulled = false; this.dust.renderOrder = 6; sc.add(this.dust);
    for (let i = 0; i < n; i++) this.puffs.push({ x: 0, y: -9, z: 0, t: 9, s: 0, vx: 0, vz: 0 });
    // أسهم الطريق
    const cg = new THREE.BufferGeometry(), a = [[-1.05, -1.1], [0, 0.5], [0, 1.9], [-1.05, 0.3], [1.05, -1.1], [1.05, 0.3]]; const tri = [0, 1, 2, 0, 2, 3, 4, 2, 1, 4, 5, 2];
    cg.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap((i) => [a[i]![0]!, 0, a[i]![1]!]), 3));
    this.chev = new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -75 }), 9); this.chev.frustumCulled = false; this.chev.renderOrder = -2; sc.add(this.chev);
    this.resetRun(); autoArrange(this.items); this.rig.syncCargo(this.items);
    this.resize(); this.renderer.compile(sc, this.camera);
  }

  // ================= الحالات
  resetRun() {
    this.items = makeItems(this.level.cargo as Record<ItemKind, number>); this.rig.syncCargo(this.items);
    this.trust = 100; this.seconds = 0; this.served = 0; this.correct = 0; this.leg = 0; this.selected = null; this.missed.clear(); this.spillT = this.hold = 0; this.halfSaid = this.parkSaid = false; this.site = null; this.camInit = false; this.last.clear();
    const p = this.world.lane(9); this.body = newBody(p.x, p.z, p.h); this.prev = { ...this.body }; this.pathS = 9;
    for (const h of this.world.holes) h.in = 0; for (const c of this.world.crossings) { c.state = 'wait'; c.t = 0; c.person.x = c.from[0]; c.person.z = c.from[1]; c.person.stride = 0; c.person.visible = true; }
    for (const l of [...this.leaving.map((x) => x.p), ...this.q.map((x) => x.p)]) this.world.crowd.remove(l); this.leaving = []; this.q = [];
    this.traffic.reset(20); this.world.setZone(null); this.cockpitView = false; this.rig.cockpit(false);
  }
  private set(s: State) { this.state = s; this.input.enabled = s === 'drive'; this.input.clear(); this.rig.grid.visible = s === 'loading'; this.canvas.style.touchAction = 'none'; this.ui.show(s, this); this.resize(); }
  toMenu() { this.paused = false; this.sound.suspend(false); this.resetRun(); autoArrange(this.items); this.rig.syncCargo(this.items); this.set('menu'); }
  toPaper() { this.resetRun(); this.set('paper'); }
  toLoading() { this.set('loading'); this.selected = this.items[0] ?? null; this.refreshLoad(); this.ui.say('umKhalil', 'كل إشي إله محلّه: الثقيل تحت وقدّام، والزيت فوق ما عليه إشي.'); }
  get allPlaced() { return this.items.every((i) => i.placed); }
  startDrive() {
    if (!this.allPlaced) return;
    this.selected = null; this.rig.showGhost(null); this.load = loadOf(this.items); this.leg = 0; this.nextLeg(); this.set('drive'); this.cue('start', true);
  }
  private nextLeg() { const s = this.world.sites[this.leg]!; this.site = s; this.world.setZone(s); this.parkSaid = false; this.makeNav(); }
  /** يتبع خط الرحلة ما دام اللاعب عليه. إذا ابتعد، يرجّعه إلى الاقتراب الصحيح قبل المحطة حتى تبقى على يمينه. */
  private makeNav() {
    const s = this.site!, path = this.world.path, end = Math.min(path.length, s.s + 4), b = this.body, at = path.project(b.x, b.z, this.pathS);
    if (at.d < 9 && at.s < s.s + 6) this.nav = path.slice(at.s, end);
    else { const from = Math.max(0, s.s - 45), q = path.at(from), r = this.world.roads.route([b.x, b.z], [q.x, q.z], [Math.sin(b.h), Math.cos(b.h)], [q.dx, q.dz]); this.nav = new Path([...r, ...path.slice(from, end).pts]); }
    this.navS = 0;
  }
  get distance() { return Math.max(0, this.nav.length - 4 - this.navS); }
  toggleCamera() { this.cockpitView = !this.cockpitView; this.rig.cockpit(this.cockpitView); this.camInit = false; this.sound.tap(); }
  togglePause() { if (this.state !== 'drive' && this.state !== 'serve') return; this.paused = !this.paused; this.sound.suspend(this.paused); this.input.clear(); this.ui.pause(this.paused); }
  /** يرجّع المركبة إلى مسربها إذا علقت. */
  recover() { const s = this.world.path.project(this.body.x, this.body.z).s, p = this.world.lane(clamp(s, 9, this.site!.s - 12 > 9 ? this.site!.s - 12 : s)); this.body = newBody(p.x, p.z, p.h); this.prev = { ...this.body }; this.camInit = false; this.pathS = s; this.seconds += 5; this.makeNav(); }

  // ================= التحميل
  refreshLoad() { this.rig.syncCargo(this.items); this.load = loadOf(this.items); this.ui.loading(this); }
  select(kind: ItemKind) { this.selected = this.items.find((i) => i.kind === kind && !i.placed) ?? null; this.sound.tap(); this.ui.loading(this); }
  rotate() { this.rot = !this.rot; this.sound.tap(); this.ui.loading(this); }
  arrange() { autoArrange(this.items); this.selected = null; this.rig.showGhost(null); this.sound.put(true); this.refreshLoad(); }
  putAt(x: number, y: number): boolean {
    const it = this.selected; if (!it) return false;
    const rot = this.rot && it.kind === 'rice';
    if (!place(this.items, it, x, y, rot)) { this.sound.bad(); return false; }
    this.sound.put(it.kind !== 'basket' && it.kind !== 'oil'); this.selected = this.items.find((i) => i.kind === it.kind && !i.placed) ?? this.items.find((i) => !i.placed) ?? null; this.rig.showGhost(null); this.refreshLoad(); return true;
  }
  private picking() {
    const ray = new THREE.Raycaster(), v = new THREE.Vector2(), c = this.canvas;
    const cell = (e: PointerEvent): { x: number; y: number; item: Item | null } | null => {
      const b = c.getBoundingClientRect(); v.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(v, this.camera);
      const id = this.rig.pick(ray), hit = id && this.items.find((i) => i.id === id.item), o = this.rig.trailer;
      let p: THREE.Vector3 | null = null; let item: Item | null = null;
      if (id && hit) { item = hit; p = o.worldToLocal(id.point); }
      else { const q = new THREE.Vector3(); if (ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -DECK.y), q)) p = o.worldToLocal(q); }
      if (!p) return null;
      const x = Math.round(1 - p.x / DECK.cellW), y = Math.floor((DECK.front - 0.06 - p.z) / DECK.cellL);
      if (!item && (x < 0 || y < 0 || x >= GRID.w || y >= GRID.l)) return null;
      return { x: clamp(x, 0, 2), y: clamp(y, 0, 4), item };
    };
    const fit = (x: number, y: number) => { const it = this.selected!, rot = this.rot && it.kind === 'rice'; return { x: rot ? Math.min(x, 1) : x, y: it.kind === 'rice' && !rot ? Math.min(y, 3) : y, rot }; };
    const hover = (e: PointerEvent) => { const k = cell(e); if (!k || !this.selected) { this.rig.showGhost(null); return; } const f = fit(k.x, k.y), z = dropLayer(this.items, this.selected, f.x, f.y, f.rot); this.rig.showGhost(this.selected, f.x, f.y, z < 0 ? 2 : z, f.rot, z >= 0); };
    addEventListener('pointermove', (e) => { if (this.state === 'loading') hover(e); });
    addEventListener('pointerup', (e) => {
      if (this.state !== 'loading') return;
      const drag = this.ui.dragging; this.ui.dragging = false;
      if (e.target !== c && !drag) return;
      if (drag && document.elementFromPoint(e.clientX, e.clientY) !== c) { this.rig.showGhost(null); return; }
      const k = cell(e); if (!k) return;
      if (this.selected) { const f = fit(k.x, k.y); if (this.putAt(f.x, f.y) || drag) return; }
      if (k.item && canLift(this.items, k.item)) { k.item.placed = false; this.selected = k.item; this.sound.tap(); this.refreshLoad(); }
    });
  }

  // ================= الكلام
  cue(c: Cue, force = false, who: Speaker = 'abuAbed') {
    if (!force && (this.cueT > 0 || (this.last.get(c) ?? -99) > this.seconds - 7)) return;
    const l = DIALOGUE[c]; let i = this.cues.get(c) ?? Math.floor(Math.random() * l.length); i = (i + 1) % l.length; this.cues.set(c, i); this.last.set(c, this.seconds); this.cueT = 3.6; this.ui.say(who, l[i]!);
  }
  private hurt(type: Parameters<typeof damage>[1]['type'], force: number) { const d = damage(this.items, { type, force: force * DIFFICULTY[this.save.settings.difficulty].damage }); if (d > 0.02) { this.ui.flash('cargo'); this.rig.syncCargo(this.items); } }
  private lose(n: number) { this.trust = clamp(this.trust + n, 0, 100); if (n < -2) this.ui.flash('trust'); }

  // ================= خطوة المحاكاة 60Hz
  step() {
    const dt = STEP; this.prev = { ...this.body };
    this.cueT = Math.max(0, this.cueT - dt);
    if (this.state === 'drive') this.stepDrive(dt);
    if (this.state === 'serve') this.stepServe(dt);
    const b = this.body;
    this.world.update(dt, b.x, b.z, (p) => this.avoid(p));
    if (this.state !== 'drive') this.traffic.update(dt, b, this.pathS, { front: V.front, rear: V.rear }, this.trailerDiscs());
    this.stepPuffs(dt);
  }
  private trailerDiscs(): [number, number][] { const b = this.body, h = hitchPoint(b, V); return [local(h[0], h[1], b.th, -1.6, 0), local(h[0], h[1], b.th, -3.6, 0)]; }
  private stepDrive(dt: number) {
    const b = this.body, w = this.world, inp = { ...this.input.read() };
    this.seconds += dt;
    // الناس أولًا: فرملة تلقائية
    this.autoBrake = false;
    const reach = 2.4 + Math.abs(b.v) * 0.45 + (b.v * b.v) / 9;
    if (b.v > 0.2) for (const p of w.crowd.people) {
      if (p === this.abu || !p.visible) continue;
      const dx = p.x - b.x, dz = p.z - b.z; if (Math.abs(dx) > 34 || Math.abs(dz) > 34) continue;
      const f = dx * Math.sin(b.h) + dz * Math.cos(b.h) - V.front, bend = (f + 3) * (f + 3) * Math.tan(b.steer) / V.wheelbase * 0.5, l = dx * Math.cos(b.h) - dz * Math.sin(b.h) - bend;
      if (f > -0.6 && f < reach && Math.abs(l) < 1.55) { this.autoBrake = true; if (b.v > 6.5 && f < reach * 0.8 && !this.missed.has(p)) { this.missed.add(p); this.lose(BALANCE.trust.nearMiss); this.cue('person', true); } }
    }
    if (this.autoBrake) { inp.gas = 0; inp.brake = 1.5; }
    if (this.spillT > 0) { this.spillT -= dt; inp.gas = inp.reverse = 0; inp.brake = 1.5; if (this.spillT <= 0) this.seconds += 4; }
    stepBody(b, V, T, this.load, inp, { push: (x, z) => w.roads.push(x, z), soft: (x, z) => clamp((w.roads.nearest(x, z)?.d ?? 1) + 1.0, 0, 1) * 0.6 }, dt);
    const hit = hitPotholes(b, V, T, w.holes);
    if (hit.force > 0.12) { this.sound.bump(clamp(hit.force, 0, 1)); this.rig.jolt(hit.force); this.hurt('bump', hit.cargo || hit.force * 0.2); if (hit.force > 0.4) { this.cue('pothole'); this.vibrate(30); } }
    const on = w.path.project(b.x, b.z, this.pathS); this.pathS = on.d < 14 ? on.s : w.path.project(b.x, b.z).s;
    const cr = this.traffic.update(dt, b, this.pathS, { front: V.front, rear: V.rear }, this.trailerDiscs());
    if (cr > 1.2) { this.sound.crash(); this.rig.jolt(0.6); this.hurt('crash', clamp(cr / 6, 0.2, 1.6)); this.lose(BALANCE.trust.crash); this.cue('crash', true); this.vibrate(70); }
    if (b.hit > 2.2) { this.sound.crash(); this.rig.jolt(0.4); this.hurt('crash', clamp(b.hit / 9, 0, 1.2)); this.lose(BALANCE.trust.wall); this.cue(b.hit > 5 ? 'crash' : 'wall'); this.vibrate(40); }
    if (b.tip > 0.62) { this.hurt('corner', (b.tip - 0.62) * dt * 14); if (b.tip > 0.72) this.cue('corner'); }
    if (b.tip > 1.02 && this.spillT <= 0) { this.spillT = BALANCE.spillHold; this.sound.crash(); this.hurt('spill', 1); this.cue('spill', true); }
    if (b.long < -7.2 && Math.abs(b.v) > 3 && !this.autoBrake) { this.hurt('brake', dt * 6); this.cue('brake'); }
    if (b.jack) { this.jackT += dt; if (this.jackT > 0.5) this.cue('jack'); } else this.jackT = 0;
    if (b.offroad > 0.35 && Math.abs(b.v) > 3) this.cue('offroad');
    // الزمور
    const horn = this.input.horn; if (horn !== this.hornWas) { this.sound.horn(horn); this.hornWas = horn; } if (horn) { this.hornT += dt; if (this.hornT > 1.6) { this.cue('horn'); this.hornT = 0; } }
    // الملاحة
    const pr = this.nav.project(b.x, b.z, this.navS); this.navS = pr.s; this.offT = pr.d > 13 ? this.offT + dt : 0; if (this.offT > 1.5) { this.offT = 0; this.makeNav(); }
    const total = this.world.trip; if (!this.halfSaid && this.pathS > total * 0.5) { this.halfSaid = true; this.cue('half'); }
    if (!this.parkSaid && this.distance < 70) { this.parkSaid = true; this.cue('park', true); }
    this.stillT = Math.abs(b.v) < 0.3 ? this.stillT + dt : 0; if (this.stillT > 11 && this.distance > 15) { this.stillT = 4; this.cue('idle'); }
    this.crossings(dt);
    // الوصول
    const s = this.site!.pose, c = local(b.x, b.z, b.h, 1.4, 0), dx = c[0] - s.x, dz = c[1] - s.z, al = dx * s.dx + dz * s.dz, ac = dx * s.rx + dz * s.rz;
    const inside = Math.abs(al) < BALANCE.zone.along && Math.abs(ac) < BALANCE.zone.across;
    this.hold = inside && Math.abs(b.v) < BALANCE.zone.speed ? this.hold + dt : 0; this.ui.inZone = inside;
    if (this.hold > 0.7) this.startServe();
    const smoke = Math.abs(b.v) * (0.25 + b.offroad); if (Math.random() < smoke * dt * 3.2) this.puff(...trailerAxle(b, V, T), 0.8 + b.offroad);
  }
  private vibrate(ms: number) { try { navigator.vibrate?.(ms); } catch { /* غير مدعوم */ } }
  /** لا يُدهس أحد: كل شخص يقترب من جسم المركبة يُزاح خطوة إلى الجنب. */
  private avoid(p: Person) {
    const b = this.body, h = hitchPoint(b, V);
    if (Math.abs(p.x - b.x) > 11 || Math.abs(p.z - b.z) > 11) return;
    for (const [x, z, a, f, r, w] of [[b.x, b.z, b.h, V.front + 0.7, V.rear, V.width / 2 + 0.45], [h[0], h[1], b.th, 0, T.length + T.rear + 0.3, T.width / 2 + 0.45]] as const) {
      const dx = p.x - x, dz = p.z - z, u = dx * Math.sin(a) + dz * Math.cos(a), l = dx * Math.cos(a) - dz * Math.sin(a);
      if (u < f && u > -r && Math.abs(l) < w) { const o = (l >= 0 ? w : -w) - l; p.x += Math.cos(a) * o; p.z -= Math.sin(a) * o; }
    }
  }
  private crossings(dt: number) {
    const b = this.body;
    for (const c of this.world.crossings) {
      const ds = c.s - this.pathS - V.front;
      if (c.state === 'wait' && ds < 48 && ds > 9 && this.state === 'drive') { const eta = ds / Math.max(0.5, b.v); if (eta > 3.4) c.state = 'cross'; else c.person.pose = 2; }
      if (c.state === 'cross') {
        const L = Math.hypot(c.to[0] - c.from[0], c.to[1] - c.from[1]), v = c.person.look === 'man' ? 1.7 : c.person.look === 'woman' ? 1.5 : 1.15; c.t = Math.min(1, c.t + (v * dt) / L); c.person.stride = 0.9; c.person.pose = 0;
        c.person.x = lerp(c.from[0], c.to[0], c.t); c.person.z = lerp(c.from[1], c.to[1], c.t); if (c.t >= 1) { c.state = 'done'; c.person.stride = 0; }
      }
    }
  }

  // ================= التوزيع
  private startServe() {
    this.body.v = 0; this.hold = 0; const s = this.site!; const fams = families(this.level.seed, this.leg, this.level.stops[this.leg]!.families);
    const r = rng(this.level.seed + this.leg * 7 + 1);
    this.q = fams.map((fam, i) => { const p = this.queueSpot(i), q = this.world.crowd.add(r, fam.look, p.x, p.z, p.h); return { fam, p: q }; });
    this.world.setZone(null); this.cardT = 0; this.lockT = 1.4; this.fetch = 0; this.camInit = false; if (this.cockpitView) { this.cockpitView = false; this.rig.cockpit(false); }
    s.crew.hamoudeh.stride = 0; this.set('serve'); this.cue('arrive', true); this.ui.card(null, 0, 0);
  }
  /** نقطة في إحداثيات الموقع: ‎+z نحو الشارع و‎+x عكس اتجاه السير. */
  private siteAt(x: number, z: number) { const s = this.site!, p = s.pose, c = s.center; return { x: c[0] - p.dx * x - p.rx * z, z: c[1] - p.dz * x - p.rz * z }; }
  private queueSpot(i: number) { const s = this.site!.pose, a = i === 0 ? this.siteAt(-1.6, 1.95) : this.siteAt(-1.75 - i * 0.95, 2.25 + (i % 2) * 0.12); return { ...a, h: i === 0 ? Math.atan2(s.rx, s.rz) : Math.atan2(-s.dx, -s.dz) }; }
  get family(): Family | null { return this.state === 'serve' && this.lockT <= 0 ? this.q[0]?.fam ?? null : null; }
  give(k: ParcelKind) {
    const cur = this.q[0]; if (!cur || this.lockT > 0 || this.paused) return;
    const ok = cur.fam.want === k; this.served++; if (ok) { this.correct++; this.lose(BALANCE.trust.correct); this.sound.stamp(); this.sound.good(); this.cue('right', true, 'samar'); } else { this.seconds += 3; this.sound.bad(); this.cue(cur.fam.want === 'diabetic' ? 'missedDiabetic' : k === 'infant' ? 'wrongInfant' : k === 'diabetic' ? 'wrongDiabetic' : 'wrong', true, 'samar'); }
    this.lockT = ok ? 0.85 : 1.9; this.ui.stamp(ok, k, cur.fam.want);
  }
  private stepServe(dt: number) {
    this.seconds += dt; const card = DIFFICULTY[this.save.settings.difficulty].card;
    // حمودة وليان ينقلان من المقطورة إلى الطاولة
    this.fetch += dt * 0.34; for (const [i, p] of [this.site!.crew.hamoudeh, this.site!.crew.layan].entries()) { const t = (this.fetch + i * 0.5) % 1, out = t < 0.5, k = out ? t * 2 : 2 - t * 2, a = this.siteAt(1.3 + i * 0.7, 1.9), h = hitchPoint(this.body, V), e = local(h[0], h[1], this.body.th, -4.2 + i * 1.2, -1.75), x0 = p.x, z0 = p.z; p.x = lerp(a.x, e[0], k); p.z = lerp(a.z, e[1], k); if (Math.hypot(p.x - x0, p.z - z0) > 1e-4) p.h = Math.atan2(p.x - x0, p.z - z0); p.stride = 0.9; p.pose = out ? 0 : 1; p.visible = Math.hypot(p.x - this.camera.position.x, p.z - this.camera.position.z) > 2.6; } // لا يمر ملاصقًا للكاميرا
    for (const l of this.leaving) { l.t += dt; const s = this.site!.pose, k = l.t < 1.3 ? 1 : 0; l.p.stride = 0.8; l.p.pose = 1; const vx = k ? -s.rx * 0.5 + s.dx * 0.6 : s.dx * 0.9, vz = k ? -s.rz * 0.5 + s.dz * 0.6 : s.dz * 0.9; l.p.x += vx * 1.3 * dt; l.p.z += vz * 1.3 * dt; l.p.h = Math.atan2(vx, vz); if (l.t > 13) this.world.crowd.remove(l.p); }
    this.leaving = this.leaving.filter((l) => l.t <= 13);
    this.q.forEach((o, i) => { const t = this.queueSpot(i), d = Math.hypot(t.x - o.p.x, t.z - o.p.z); if (d > 0.04) { const k = Math.min(1, (1.6 * dt) / d); o.p.x += (t.x - o.p.x) * k; o.p.z += (t.z - o.p.z) * k; o.p.stride = 0.7; } else o.p.stride = 0; o.p.h += wrap(t.h - o.p.h) * Math.min(1, dt * 7); });
    if (this.lockT > 0) {
      this.lockT -= dt; if (this.lockT > 0) return;
      const n = this.level.stops[this.leg]!.families, done = this.served - this.level.stops.slice(0, this.leg).reduce((a, q) => a + q.families, 0);
      if (done > n - this.q.length) { const o = this.q.shift(); if (o) this.leaving.push({ p: o.p, t: 0 }); }
      if (!this.q.length) { this.endServe(); return; }
      this.cardT = 0; this.ui.card(this.q[0]!.fam, n - this.q.length + 1, n); return;
    }
    this.cardT += dt; this.ui.cardTime(card ? clamp(1 - this.cardT / card, 0, 1) : -1); if (card && this.cardT > card && this.cardT - dt <= card) { this.seconds += 3; this.cue('slow', true, 'samar'); }
  }
  private endServe() {
    const left = this.level.stops.length - this.leg, on = this.items.filter((i) => i.placed).sort((a, b) => b.z - a.z || b.y - a.y); on.slice(0, Math.ceil(on.length / left)).forEach((i) => (i.placed = false)); this.rig.syncCargo(this.items); this.load = loadOf(this.items);
    for (const c of Object.values(this.site!.crew)) { c.stride = 0; c.pose = c === this.site!.crew.samar ? 0 : 2; }
    this.leg++; this.camInit = false;
    if (this.leg < this.level.stops.length) { this.nextLeg(); this.set('drive'); this.cue('next', true); } else this.finish();
  }
  private finish() {
    const bad = spoiled(this.items), d = DIFFICULTY[this.save.settings.difficulty]; this.seconds += bad * BALANCE.supplementaryTrip;
    const sc = score({ condition: condition(this.items), correct: this.correct, served: this.served, trust: this.trust, seconds: this.seconds, par: this.level.parTime, timed: d.timed });
    const old = this.save.stars[this.level.id]; this.save.points += Math.max(0, sc.points - (old?.best ?? 0) * 2); this.save.stars[this.level.id] = { stars: Math.max(old?.stars ?? 0, sc.stars), best: Math.max(old?.best ?? 0, sc.total) }; writeSave(this.save);
    this.leg = this.level.stops.length - 1; this.set('report'); this.ui.report({ ...sc, spoiled: bad, seconds: this.seconds, served: this.served, correct: this.correct }); this.sound.win();
  }

  // ================= العرض
  private puff(x: number, z: number, s: number) { const p = this.puffs[this.puffI++ % this.puffs.length]!; Object.assign(p, { x: x + Math.random() - 0.5, y: 0.25, z: z + Math.random() - 0.5, t: 0, s, vx: (Math.random() - 0.5) * 0.7, vz: (Math.random() - 0.5) * 0.7 }); }
  private stepPuffs(dt: number) { for (const p of this.puffs) if (p.t < 2) { p.t += dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += dt * 0.45; } }
  resize() {
    const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.tier.pixel)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h;
    this.camera.fov = w < h ? 68 : 54; this.camera.clearViewOffset();
    // إزاحة المشهد بعيدًا عن لوحة الواجهة في شاشات التحميل والتوزيع والقائمة
    const port = w < h, f = { loading: port ? [0, 0.265] : [-0.17, 0], serve: port ? [0, 0.22] : [-0.17, 0.02], menu: port ? [0, 0.16] : [-0.17, 0], paper: port ? [0, 0] : [-0.2, 0], report: port ? [0, 0] : [-0.2, 0], drive: [0, 0] }[this.state];
    if (f[0] || f[1]) this.camera.setViewOffset(w, h, -f[0]! * w, f[1]! * h, w, h);
    this.camera.updateProjectionMatrix();
  }
  private aim(p: THREE.Vector3, t: THREE.Vector3, rate: number, dt: number) { if (!this.camInit) { this.camP.copy(p); this.camT.copy(t); this.camInit = true; } const k = 1 - Math.exp(-rate * dt); this.camP.lerp(p, k); this.camT.lerp(t, k); this.camera.position.copy(this.camP); this.camera.lookAt(this.camT); }
  private updateCamera(b: Body, dt: number) {
    const port = innerWidth < innerHeight, at = (o: THREE.Object3D, x: number, y: number, z: number) => o.localToWorld(new THREE.Vector3(x, y, z)); this.rig.group.updateMatrixWorld(true);
    if (this.state === 'menu' || this.state === 'paper' || (this.state === 'report')) {
      this.menuT += dt * (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1); const a = 2.5 + Math.sin(this.menuT * 0.12) * 0.28, R = port ? 11.5 : 9.2; this.aim(new THREE.Vector3(...(() => { const p = local(b.x, b.z, b.h, -1.6 + Math.cos(a) * R, Math.sin(a) * R * 0.72); return [p[0], 2.1, p[1]] as const; })()), at(this.rig.truck, -0.5, 1.25, -1.4), 4, dt);
    } else if (this.state === 'loading') { const k = port ? 1.62 : 1.06; this.aim(at(this.rig.trailer, 0, 4.7 * k, -2.75 - 3 * k), at(this.rig.trailer, 0, 0.75, -2.75), 5, dt); }
    else if (this.state === 'serve') { const e = this.siteAt(port ? 3.6 : 3.2, port ? 6.4 : 5.6), t = this.siteAt(-2.4, 1.3); this.aim(new THREE.Vector3(e.x, 2.15, e.z), new THREE.Vector3(t.x, 1.15, t.z), 5, dt); }
    else if (this.cockpitView) { this.look = damp(this.look, b.steer * 3.2, 4, dt); const e = this.rig.eye(this.look); this.camera.position.copy(e.p); this.camera.lookAt(e.t); }
    else {
      const h = b.h - wrap(b.h - b.th) * 0.55, back = (port ? 13.2 : 12.2) + Math.abs(b.v) * 0.12, up = port ? 5.6 : 4.5, side = 0.0;
      const p = local(b.x, b.z, h, -back + 1, side), t = local(b.x, b.z, b.h, 6 + b.v * 0.35, b.steer * 3); const q = this.world.roads.nearest(p[0], p[1]);
      if (q && q.d > 2.2) { const l = q.d + q.hw, k = (q.d - 2.2) / l; p[0] += (q.x - p[0]) * k; p[1] += (q.z - p[1]) * k; }
      this.aim(new THREE.Vector3(p[0], up, p[1]), new THREE.Vector3(t[0], 1.3, t[1]), 5.5, dt);
      const sh = clamp(Math.abs(b.pitchV) * 0.02, 0, 0.05); this.camera.position.y += (Math.random() - 0.5) * sh;
    }
  }
  private lerpBody(a: number): Body { const p = this.prev, b = this.body, o = { ...b }; for (const k of ['x', 'z', 'steer', 'roll', 'pitch', 'tRoll', 'tPitch'] as const) o[k] = lerp(p[k], b[k], a); o.h = p.h + wrap(b.h - p.h) * a; o.th = p.th + wrap(b.th - p.th) * a; return o; }
  frame(dt: number) {
    if (this.lost) return;
    const run = !this.paused;
    if (run) { this.acc = Math.min(this.acc + dt, 0.12); while (this.acc >= STEP) { this.step(); this.acc -= STEP; } }
    const b = this.lerpBody(run ? this.acc / STEP : 1); this.rig.pose(b, run ? dt : 0);
    // أبو العبد واقف على الدرجة الخلفية
    const L = DECK.front - 5 * DECK.cellL - 0.12, standing = this.state !== 'serve' && this.state !== 'loading';
    if (standing) { const p = this.rig.trailer.localToWorld(new THREE.Vector3(-0.32, 0.55, L - 0.3)); this.abu.x = p.x; this.abu.y = p.y; this.abu.z = p.z; this.abu.h = b.th; this.abu.tilt = b.tRoll; this.abu.pose = 0; }
    else if (this.state === 'loading') { const p = local(...hitchPoint(b, V), b.th, -5.6, 2.1); this.abu.x = p[0]; this.abu.z = p[1]; this.abu.y = 0; this.abu.h = b.th - 0.7; this.abu.tilt = 0; }
    else { const p = this.siteAt(0.6, 1.7); this.abu.x = p.x; this.abu.z = p.z; this.abu.y = 0; this.abu.tilt = 0; this.abu.pose = 2; this.abu.h = this.q[0] ? Math.atan2(this.q[0].p.x - p.x, this.q[0].p.z - p.z) : 0; }
    this.updateCamera(b, Math.min(dt, 0.1));
    if (this.frames++ % 8 === 0) { this.world.props.update(this.camera.position.x, this.camera.position.z, this.tier.range); }
    this.traffic.render(); this.drawDust(); this.drawChevrons();
    const inp = this.input.read(); this.sound.engine(b.v, this.state === 'drive' ? Math.max(inp.gas, inp.reverse * 0.6) : 0, b.offroad, this.state === 'drive' && run, dt);
    if (this.cockpitView && this.state === 'drive' && this.tier.mirrors) this.rig.renderMirror(this.renderer, this.scene);
    this.renderer.render(this.scene, this.camera);
    this.ui.frame(this, dt); if (run) this.gov.frame(dt);
  }
  private drawDust() { const m = new THREE.Matrix4(), s = new THREE.Vector3(), t = new THREE.Vector3(); this.puffs.forEach((p, i) => { const k = p.t < 2 ? Math.sin((p.t / 2) * Math.PI) * (0.7 + p.t * 1.5) * p.s : 0; m.compose(t.set(p.x, p.y, p.z), this.camera.quaternion, s.setScalar(k)); this.dust.setMatrixAt(i, m); }); this.dust.instanceMatrix.needsUpdate = true; }
  private drawChevrons() {
    this.chev.visible = this.state === 'drive'; if (!this.chev.visible) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), y = new THREE.Vector3(0, 1, 0), base = Math.ceil((this.navS + 9) / 11) * 11;
    for (let i = 0; i < 9; i++) { const s = base + i * 11, ok = s < this.nav.length - 12, a = this.nav.at(s - 2), c = this.nav.at(s + 2), p = this.nav.at(s), l = Math.hypot(a.dx + c.dx, a.dz + c.dz) || 1, dx = (a.dx + c.dx) / l, dz = (a.dz + c.dz) / l, o = 2.2; m.compose(new THREE.Vector3(p.x - dz * o, 0.06, p.z + dx * o), q.setFromAxisAngle(y, Math.atan2(dx, dz)), new THREE.Vector3(ok ? 1 : 0, 1, ok ? 1 : 0)); this.chev.setMatrixAt(i, m); }
    this.chev.instanceMatrix.needsUpdate = true;
  }
  /** موضع رأس المتحدث على الشاشة لفقاعة الكلام. */
  headOf(who: Speaker): { x: number; y: number } | null {
    if (this.cockpitView && this.state === 'drive') return null;
    const p = who === 'abuAbed' ? this.abu : who === 'samar' ? this.site?.crew.samar : who === 'umKhalil' ? this.world.depot.umKhalil : null; if (!p || !p.visible) return null;
    const v = new THREE.Vector3(p.x, p.y + 1.95, p.z).project(this.camera); if (v.z > 1 || Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.98) return null; return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }
  cellScreen(x: number, y: number) { const v = this.rig.trailer.localToWorld(new THREE.Vector3(...cellPos(x, y, 0))).project(this.camera); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; }
  get loadInfo() { return this.load; }
  get cars() { return this.traffic.cars; }
  get stats() { const i = this.renderer.info.render; return { calls: i.calls, triangles: i.triangles, tier: this.tier.id }; }
  get minimap() { return { roads: this.world.roads, nav: this.nav, body: this.body, site: this.site }; }
  dispose() { this.renderer.dispose(); this.sound.stop(); }
}
