import { breezeT, Post } from '../core/post';
import { makeShaft } from '../world/weather';
import { lang, t } from '../core/lang';
import { shadowOnly } from '../world/buildings';
import * as THREE from 'three';
import { BALANCE, DIFFICULTY, LIGHT } from '../config/balance';
import type { Sound } from '../core/audio';
import { Input } from '../core/input';
import { clamp, damp, lerp, rng, wrap } from '../core/math';
import { chooseTier, Governor, type Tier } from '../core/quality';
import { writeSave, type Save } from '../core/save';
import { AID, ITEMS, type ItemKind, type Rule } from '../data/aid';
import { DIALOGUE, type Cue, type Speaker } from '../data/dialogue';
import { LINE_IDS, THEMES } from '../data/lines';
import type { MissionId } from '../data/strings';
import { care, crewPace, TRAILERS, tuned, VEHICLES, type Trailer, type TrailerId, type Vehicle, type VehicleId } from '../data/vehicles';
import type { UI } from '../ui/ui';
import { hitchPoint, hitPotholes, local, newBody, STEP, stepBody, trailerAxle, type Body, type Load } from '../vehicles/physics';
import { Rig } from '../vehicles/rig';
import type { Person } from '../world/people';
import { purge } from '../world/build';
import { Path, type MapData } from '../world/roads';
import { soft } from '../world/textures';
import { loadPhotos, skyTexture } from '../world/photos';
import { makeSky, World, type LevelData, type Site } from '../world/world';
import { autoArrange, BARE, canLift, type Care, chill, condition, damage, dropLayer, GRID, HOT, type Item, loadOf, makeItems, place, soak, spoiled, tankLoad } from './cargo';
import { families, type Family } from './distribution';
import { bestTrailer, fairPar, lineOpen, trailerOptions } from './progress';
import { score, type Score } from './scoring';
import { Convoy } from './convoy';
import { Neighbours } from './neighbours';
import { Lamps, Marks } from '../world/marks';
import type { Medal } from '../core/save';
import { Traffic } from './traffic';
import { cellPos, DECK } from '../vehicles/models';

/** street وdig وreveal لنسخة «نعمّرها» وحدها. */
export type State = 'street' | 'dig' | 'reveal' | 'diary' | 'menu' | 'book' | 'garage' | 'paper' | 'loading' | 'drive' | 'serve' | 'extra' | 'report';
export interface Report extends Score { spoiled: number; seconds: number; served: number; correct: number; earned: number; /** انفتح الخط التالي بهذه النتيجة */ opened: boolean; /** لمسات الكابتن المحققة، والجديد منها */ medals: Medal[]; fresh: Medal[] }
export type LoadLevel = (id: MissionId) => Promise<{ level: LevelData; map: MapData }>;

/** ما يحتاجه المحرك من الواجهة؛ لكل لعبة واجهتها. */
export type Host = Pick<UI, 'card' | 'cardTime' | 'dragging' | 'fatal' | 'flash' | 'frame' | 'inZone' | 'loading' | 'offline' | 'pause' | 'report' | 'say' | 'show' | 'stamp' | 'wait'>;

/** استراحة إطار حتى تُرسم شاشة الانتظار قبل العمل الثقيل. */
const pause = () => new Promise<void>((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 120); });

export class Game {
  state: State = 'menu'; paused = false;
  items: Item[] = []; selected: Item | null = null; rot = false;
  trust = 100; seconds = 0; served = 0; correct = 0; leg = 0;
  body: Body = newBody(0, 0, 0); protected prev: Body = this.body;
  input = new Input();
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(56, 1, 0.12, 620);
  world!: World; rig!: Rig; level!: LevelData; V: Vehicle = VEHICLES.pickup; T: Trailer = TRAILERS.open; vehicleId: VehicleId = 'pickup'; trailerId: TrailerId = 'open';
  /** حالة المعونات الخاصة: حرارة الوجبات، وتعبئة الخزان، وطاقة نعناع */
  heat = 100; fill = 1; energy = 100; /** سولار، وشبكة الاتصالات في فصل «أيام صعبة» */ fuel = 100; noSignal = false; protected turnAt = 0; protected passed = 0; extra = false; protected care: Care = BARE; protected spare: Item[] = []; protected sent = false; protected env: THREE.WebGLRenderTarget | null = null; protected heatSaid = false; protected traffic!: Traffic; convoy: Convoy | null = null; protected beam: THREE.SpotLight | null = null; protected mudT = 0; protected lineSaid = 0; protected seaD = 999;
  nav!: Path; navS = 0; protected pathS = 0; protected offT = 0;
  cockpitView = false; protected tier: Tier; protected gov: Governor;
  protected load: Load = { mass: 0, front: 0, side: 0, cg: 0.7 };
  protected abu!: Person; protected acc = 0; protected camP = new THREE.Vector3(); protected camT = new THREE.Vector3(); protected camInit = false; protected look = 0;
  protected cues = new Map<Cue, number>(); protected cueT = 0; protected last = new Map<Cue, number>(); protected stillT = 0; protected halfSaid = false; protected parkSaid = false;
  protected hold = 0; protected spillT = 0; protected missed = new Set<Person>(); autoBrake = false; protected hornT = 0; protected hornWas = false; protected jackT = 0;
  protected q: { fam: Family; p: Person }[] = []; protected leaving: { p: Person; t: number }[] = []; protected cardT = 0; protected lockT = 0; protected fetch = 0;
  protected dust!: THREE.InstancedMesh; protected puffs: { x: number; y: number; z: number; t: number; s: number; vx: number; vz: number }[] = []; protected puffI = 0;
  protected chev!: THREE.InstancedMesh; protected site: Site | null = null;
  // ---- إحساس القيادة
  protected marks = new Marks(260); protected lamps = new Lamps(); protected folk!: Neighbours; protected trauma = 0; protected stop = 0; protected fov = 0; protected orbit = 0; protected gifts = 0; protected frights = 0; protected creakT = 0; protected steps = new Map<Person, number>(); protected walls = 0; protected lens2 = 1; protected halt = false;
  /** درس القيادة الأول: خطوة تختفي عندما ينفذها اللاعب */ lesson = -1; protected learned = 0;
  /** مساعدة عادلة بعد محاولات متعثرة: 0 إلى 2 */ get help() { return this.save.settings.difficulty === 'expert' ? 0 : Math.min(2, this.save.tries[this.level.id] ?? 0); }
  /** خبطة تُحَس: الكاميرا واليد والجوال معًا، ولحظة توقف قصيرة للقوي فقط. */
  protected feel(k: number) { this.trauma = Math.min(1, this.trauma + k); if (k > 0.45) this.stop = 0.07; this.vibrate(Math.round(20 + k * 70), k); }
  protected menuT = 0; protected lost = false; protected frames = 0;

  constructor(protected canvas: HTMLCanvasElement, protected fetchLevel: LoadLevel, readonly save: Save, protected ui: Host, readonly sound: Sound) {
    this.tier = chooseTier(save.settings.quality);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.tier.aa, powerPreference: 'high-performance' });
    const r = this.renderer; shadowOnly(r); r.shadowMap.enabled = this.tier.shadow > 0; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.CustomToneMapping; r.info.autoReset = false; if (this.tier.post && Post.supported(r)) this.post = new Post(r);
    const touch = matchMedia('(pointer: coarse)').matches;
    this.gov = new Governor(touch ? 45 : 60, touch ? 27 : 48, () => (this.refit = true), (n) => (this.cut = n));
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; ui.fatal('lost'); });
    this.input.onAction = (a) => { if (a === 'pause') this.togglePause(); else if (this.state === 'drive' && !this.paused) { if (a === 'camera') this.toggleCamera(); else this.recover(); } };
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'drive' && !this.paused) this.togglePause(); });
    this.picking();
  }

  /** تغييرات المراقب تُطبَّق في أول الإطار التالي: تغيير حجم اللوحة بعد الرسم يمسحها فتومض. */
  protected refit = false; protected cut = -1; protected idle = 0; protected full: Tier | null = null;
  protected retune() {
    if (this.cut >= 0) {
      const n = this.cut, r = this.renderer, F = (this.full ??= this.tier); this.cut = -1;
      if (n) this.dropPost(); else if (F.post && !this.post && Post.supported(r)) { this.post = new Post(r); Post.arm(this.scene, true); }
      const sh = n < 2 && F.shadow > 0; r.shadowMap.enabled = sh; this.world.sun.castShadow = sh;
      this.tier = n < 3 ? { ...F, post: F.post && !n } : { ...F, post: false, pixel: 1, range: 0.6, mirrors: false }; if (n === 3) this.rig.dropMirrors(); this.refit = true;
    }
    if (this.refit) { this.refit = false; this.resize(); }
  }
  protected post: Post | null = null; protected shaft: THREE.Mesh | null = null; protected drawn = { calls: 0, triangles: 0 }; protected still = matchMedia('(prefers-reduced-motion: reduce)');
  protected dropPost() { if (!this.post) return; this.post.dispose(); this.post = null; Post.arm(this.scene, false); }
  /** يبني عالم مهمة: مرة عند الفتح، ومرة عند كل تبديل، ويحرّر القديم أولًا. */
  async open(id: MissionId, msg?: (p: number, t?: string) => void) {
    msg?.(0.3, t('بنرتّب الشوارع…', 'Laying out the streets…')); const { level, map } = await this.fetchLevel(id); await loadPhotos(level.timeOfDay, level.weather === 'rain'); await pause();
    if (this.world) { purge(this.traffic.group); if (this.convoy) purge(this.convoy.group); this.convoy = null; if (this.beam) { this.scene.remove(this.beam, this.beam.target); this.beam.dispose(); this.beam = null; } if (this.shaft) { purge(this.shaft); this.scene.remove(this.shaft); this.shaft = null; } this.world.dispose(); this.env?.dispose(); }
    this.level = level; this.q = []; this.leaving = []; this.missed.clear();
    const L = LIGHT[level.timeOfDay], sc = this.scene; this.renderer.toneMappingExposure = L.exposure;
    sc.fog = new THREE.FogExp2(L.fog, L.fogD);
    this.world = new World(map, level, this.tier); sc.add(this.world.group); msg?.(0.7, t('بنشغّل الموتور…', 'Starting the engine…')); await pause();
    const pm = new THREE.PMREMGenerator(this.renderer), es = new THREE.Scene(); es.add(makeSky(this.world.sun.userData.dir as THREE.Vector3, L.skyTop, L.skyLow, L.fog, L.cover, L.night, skyTexture(level.timeOfDay, level.weather === 'rain')));
    const gnd = new THREE.Mesh(new THREE.CircleGeometry(50, 24), new THREE.MeshBasicMaterial({ color: L.night ? 0x1a1c26 : 0x9c8767 })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -3; es.add(gnd);
    this.env = pm.fromScene(es, 0.02, 0.1, 100); sc.environment = this.env.texture; sc.environmentIntensity = 0.45; pm.dispose(); for (const o of [...es.children]) purge(o);
    this.traffic = new Traffic(this.world, level.traffic, this.tier.shadow > 0); sc.add(this.traffic.group, this.marks.mesh, this.lamps.mesh); this.folk = new Neighbours(this.world, rng(level.seed + 77)); this.steps.clear();
    if (level.convoy) { this.convoy = new Convoy(this.world, this.tier.shadow > 0); this.traffic.guests = [this.convoy]; sc.add(this.convoy.group); }
    if (L.night) { this.beam = new THREE.SpotLight(0xffe6bd, 420, 58, 0.52, 0.65, 1.35); sc.add(this.beam, this.beam.target); if (this.tier.detail) { this.shaft = makeShaft(); sc.add(this.shaft); } }
    this.sound.place(THEMES[level.line].hum, level.weather === 'rain', !!L.night);
    this.abu = this.world.crowd.add(rng(3), 'abuAbed', 0, 0); this.abu.scale = 1; this.abu.dye.set(0x7b8a63);
    if (!this.dust) this.effects(); (this.dust.material as THREE.MeshBasicMaterial).color.set(this.world.rain ? 0x8d989e : L.night ? 0x3b4258 : 0xcdb48c);
    this.equip(this.save.pick.vehicle, this.suited(level)); this.resetRun(); this.showcase();
    this.frames = 0; this.resize(); Post.arm(sc, !!this.post); if (this.post) this.post.compile(sc, this.camera); else this.renderer.compile(sc, this.camera); msg?.(1);
  }
  /** يركّب مركبة ومقطورة، للّعب أو للمعاينة في الكراج. */
  equip(v: VehicleId, t: TrailerId, force = false) {
    this.V = tuned(VEHICLES[v], this.save.upgrades); this.T = TRAILERS[t]; this.care = care(this.V, this.T, this.save.upgrades); this.sound.pitch = this.V.pitch;
    if (this.rig && this.vehicleId === v && this.trailerId === t && !force) return;
    this.vehicleId = v; this.trailerId = t; this.rig?.dispose(); this.rig = new Rig(this.V, this.T, { vehicle: v, trailer: t }, this.save.settings.driver, this.tier); this.scene.add(this.rig.group); this.rig.syncCargo(this.items);
  }
  get trailers(): TrailerId[] { return trailerOptions(this.level.aid, this.level.trailer, this.save); }
  get isTank() { return this.trailerId === 'tank'; }
  get weight() { return Math.round(this.isTank ? tankLoad(this.fill).mass : this.items.reduce((a, i) => a + ITEMS[i.kind].kg, 0)); }
  setFill(f: number) { this.fill = clamp(f, 0.6, 1); this.refreshLoad(); }
  protected weigh(share = 1) { this.load = this.isTank ? tankLoad(this.fill * share) : loadOf(this.items); }
  /** حمولة مرتّبة للعرض في القائمة والكراج. */
  showcase() { if (this.isTank) { this.items = []; } else { if (this.level.aid === 'water') this.items = makeItems({ basket: 9 }); autoArrange(this.items); } this.rig.syncCargo(this.items); }
  protected effects() {
    const sc = this.scene;
    // غبار العجلات
    const n = this.tier.dust; this.dust = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft(0.5), color: 0xcdb48c, transparent: true, opacity: 0.42, depthWrite: false }), n); this.dust.frustumCulled = false; this.dust.renderOrder = 6; sc.add(this.dust);
    for (let i = 0; i < n; i++) this.puffs.push({ x: 0, y: -9, z: 0, t: 9, s: 0, vx: 0, vz: 0 });
    // أسهم الطريق
    const cg = new THREE.BufferGeometry(), a = [[-1.05, -1.1], [0, 0.5], [0, 1.9], [-1.05, 0.3], [1.05, -1.1], [1.05, 0.3]]; const tri = [0, 1, 2, 0, 2, 3, 4, 2, 1, 4, 5, 2];
    cg.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap((i) => [a[i]![0]!, 0, a[i]![1]!]), 3));
    this.chev = new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -75 }), 9); this.chev.frustumCulled = false; this.chev.renderOrder = -2; sc.add(this.chev);
  }

  protected store() { writeSave(this.save); }
  // ================= الحالات
  resetRun() {
    this.items = makeItems(this.level.cargo); if (this.level.aid === 'water') for (const i of this.items) i.placed = true; this.rig.syncCargo(this.items); this.heat = this.energy = this.fuel = 100; this.noSignal = false; this.turnAt = this.passed = 0; this.fill = 1; this.extra = this.sent = this.heatSaid = false; this.spare = []; this.rig.tired = 0;
    this.trust = 100; this.seconds = 0; this.served = 0; this.correct = 0; this.leg = 0; this.selected = null; this.missed.clear(); this.spillT = this.hold = 0; this.halfSaid = this.parkSaid = false; this.site = null; this.camInit = false; this.last.clear();
    const p = this.world.lane(9); this.body = newBody(p.x, p.z, p.h); this.prev = { ...this.body }; this.pathS = 9;
    for (const h of this.world.holes) h.in = 0; for (const c of this.world.crossings) { c.state = 'wait'; c.t = 0; c.person.x = c.from[0]; c.person.z = c.from[1]; c.person.stride = 0; c.person.visible = true; }
    for (const l of [...this.leaving.map((x) => x.p), ...this.q.map((x) => x.p)]) this.world.crowd.remove(l); this.leaving = []; this.q = [];
    this.marks.clear(); this.folk.reset(); this.gifts = this.frights = this.trauma = this.stop = this.learned = 0; this.lesson = -1; this.traffic.reset(20); this.convoy?.reset(9 + BALANCE.convoy.gap); this.lineSaid = this.mudT = 0; this.world.setZone(null); this.cockpitView = false; this.rig.cockpit(false);
  }
  protected set(s: State) { this.state = s; this.input.enabled = s === 'drive'; this.input.clear(); this.rig.loading(s === 'loading'); this.canvas.style.touchAction = 'none'; this.ui.show(s, this); this.resize(); }
  protected busy = false;
  /** في الكراج: الكاميرا أمام المركبة أو خلف المقطورة حسب التبويب. */
  front = true;
  /** المقطورة المقترحة: الأنسب للمعونة، وفي المطر الشادر أولًا إذا كان متاحًا. */
  protected suited(l = this.level) { return l.weather === 'rain' && trailerOptions(l.aid, l.trailer, this.save).includes('tarp') ? 'tarp' as const : bestTrailer(l.aid, l.trailer, this.save); }
  toMenu() { this.paused = false; this.sound.suspend(false); this.equip(this.save.pick.vehicle, this.suited()); this.resetRun(); this.showcase(); this.set('menu'); }
  toBook() { this.set('book'); }
  toDiary() { this.set('diary'); }
  toGarage() { this.resetRun(); this.equip(this.save.pick.vehicle, this.save.pick.trailer); this.showcase(); this.set('garage'); }
  /** معاينة قبل الشراء؛ الخروج من الكراج يرجّع المختار. */
  preview(v: VehicleId, t: TrailerId) { this.equip(v, t, true); this.resetRun(); this.showcase(); this.camInit = true; }
  async toPaper(id?: MissionId) {
    if (this.busy) return; this.paused = false; this.sound.suspend(false);
    if (id && id !== this.level.id) { this.busy = true; this.ui.wait(true); try { await this.open(id); } catch (e) { console.warn(e); if (this.level.id === id) this.ui.fatal('load'); else { this.toBook(); this.ui.offline(); } return; } finally { this.busy = false; this.ui.wait(false); } }
    this.equip(this.save.pick.vehicle, this.trailers.includes(this.trailerId) ? this.trailerId : this.suited()); this.resetRun(); this.set('paper');
  }
  toLoading() { this.set('loading'); this.selected = this.isTank ? null : this.items[0] ?? null; this.refreshLoad(); this.cue(`load_${this.level.aid}`, true, 'umKhalil'); }
  get allPlaced() { return this.items.every((i) => i.placed); }
  startDrive() {
    if (!this.allPlaced) return;
    this.selected = null; this.rig.showGhost(null); this.weigh(); this.leg = 0; this.nextLeg(); this.lesson = this.save.taught ? -1 : 0; this.set('drive'); this.cue(this.weight > this.V.cap * 1.1 ? 'heavy' : this.level.convoy ? 'convoy' : this.level.closed.length ? 'closed' : 'start', true);
  }
  protected nextLeg() { const s = this.world.sites[this.leg]!; this.site = s; this.world.setZone(s); this.parkSaid = false; this.makeNav(); }
  /** يتبع خط الرحلة ما دام اللاعب عليه. إذا ابتعد، يرجّعه إلى الاقتراب الصحيح قبل المحطة حتى تبقى على يمينه. */
  protected makeNav() {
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
  refreshLoad() { this.rig.syncCargo(this.items); this.weigh(); this.ui.loading(this); }
  select(kind: ItemKind) { this.selected = this.items.find((i) => i.kind === kind && !i.placed) ?? null; this.sound.tap(); this.ui.loading(this); }
  rotate() { this.rot = !this.rot; this.sound.tap(); this.ui.loading(this); }
  arrange() { autoArrange(this.items); this.selected = null; this.rig.showGhost(null); this.sound.put(true); this.refreshLoad(); }
  putAt(x: number, y: number): boolean {
    const it = this.selected; if (!it) return false;
    const rot = this.rot && ITEMS[it.kind].len > 1;
    if (!place(this.items, it, x, y, rot)) { this.sound.bad(); return false; }
    this.sound.put(ITEMS[it.kind].kg >= 24); this.selected = this.items.find((i) => i.kind === it.kind && !i.placed) ?? this.items.find((i) => !i.placed) ?? null; this.rig.showGhost(null); this.refreshLoad(); return true;
  }
  protected picking() {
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
    const fit = (x: number, y: number) => { const it = this.selected!, rot = this.rot && ITEMS[it.kind].len > 1; const n = ITEMS[it.kind].len; return { x: rot ? Math.min(x, GRID.w - n) : x, y: rot ? y : Math.min(y, GRID.l - n), rot }; };
    const hover = (e: PointerEvent) => { const k = cell(e); if (!k || !this.selected) { this.rig.showGhost(null); return; } const f = fit(k.x, k.y), z = dropLayer(this.items, this.selected, f.x, f.y, f.rot); this.rig.showGhost(this.selected, f.x, f.y, z < 0 ? 2 : z, f.rot, z >= 0); };
    addEventListener('pointermove', (e) => { if (this.state === 'loading') hover(e); });
    addEventListener('pointerup', (e) => {
      if (this.state !== 'loading' || this.isTank) return;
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
  protected hurt(type: Parameters<typeof damage>[1]['type'], force: number) { const d = damage(this.items, { type, force: force * DIFFICULTY[this.save.settings.difficulty].damage * (1 - this.help * 0.14) }, this.care); if (d > 0.02) { this.ui.flash('cargo'); this.rig.syncCargo(this.items); } }
  protected lose(n: number) { this.trust = clamp(this.trust + n, 0, 100); if (n < -2) this.ui.flash('trust'); }

  // ================= خطوة المحاكاة 60Hz
  step() {
    const dt = STEP; this.prev = { ...this.body };
    this.cueT = Math.max(0, this.cueT - dt);
    if (this.state === 'drive') this.stepDrive(dt);
    if (this.state === 'serve') this.stepServe(dt);
    const b = this.body;
    this.world.update(dt, b.x, b.z, (p) => this.avoid(p), this.view());
    if (this.state !== 'drive') this.traffic.update(dt, b, this.pathS, { front: this.V.front, rear: this.V.rear }, this.trailerDiscs());
    this.stepPuffs(dt);
  }
  protected trailerDiscs(): [number, number][] { const b = this.body, h = hitchPoint(b, this.V); return [local(h[0], h[1], b.th, -1.6, 0), local(h[0], h[1], b.th, -3.6, 0)]; }
  protected stepDrive(dt: number) {
    const b = this.body, w = this.world, inp = { ...this.input.read() };
    this.seconds += dt;
    // الناس أولًا: فرملة تلقائية
    this.autoBrake = false;
    const reach = 2.4 + Math.abs(b.v) * 0.45 + (b.v * b.v) / 9;
    if (b.v > 0.2) for (const p of w.crowd.people) {
      if (p === this.abu || !p.visible) continue;
      const dx = p.x - b.x, dz = p.z - b.z; if (Math.abs(dx) > 34 || Math.abs(dz) > 34) continue;
      const f = dx * Math.sin(b.h) + dz * Math.cos(b.h) - this.V.front, bend = (f + 3) * (f + 3) * Math.tan(b.steer) / this.V.wheelbase * 0.5, l = dx * Math.cos(b.h) - dz * Math.sin(b.h) - bend;
      if (f > -0.6 && f < reach && Math.abs(l) < 1.55) { this.autoBrake = true; if (b.v > 6.5 && f < reach * 0.8 && !this.missed.has(p)) { this.missed.add(p); this.lose(BALANCE.trust.nearMiss); this.frights++; this.cue('person', true); } }
    }
    if (this.autoBrake) { inp.gas = 0; inp.brake = 1.5; }
    if (this.spillT > 0) { this.spillT -= dt; inp.gas = inp.reverse = 0; inp.brake = 1.5; if (this.spillT <= 0) this.seconds += 4; }
    stepBody(b, this.stride(dt), this.T, this.load, inp, { push: (x, z) => w.roads.push(x, z), soft: (x, z) => w.soft(x, z) }, dt);
    const hit = hitPotholes(b, this.V, this.T, w.holes);
    if (hit.force > 0.12) { this.sound.bump(clamp(hit.force, 0, 1)); this.rig.jolt(hit.force); this.sound.rattle(clamp(hit.force, 0, 1), this.items.length); this.feel(hit.force * 0.5); this.hurt('bump', hit.cargo || hit.force * 0.2); if (hit.force > 0.4 && !hit.splash) { this.cue(this.level.aid === 'veg' && Math.random() < 0.5 ? 'veg' : 'pothole'); } }
    if (hit.splash > 0.08) { this.sound.splash(hit.splash); const d = soak(this.items, hit.splash * DIFFICULTY[this.save.settings.difficulty].damage, this.care); if (d > 0.02) this.ui.flash('cargo'); if (hit.splash > 0.4) this.cue('puddle'); for (let i = 0; i < 6; i++) this.puff(b.x + (Math.random() - 0.5) * 2, b.z + (Math.random() - 0.5) * 2, 0.7); }
    this.cool(dt); if ((this.load.fluid ?? 0) > 0) { const sl = Math.abs(b.slosh); if (sl > 0.5) { this.hurt('corner', (sl - 0.5) * dt * 26); if (sl > 0.7) this.cue('slosh'); } }
    const on = w.path.project(b.x, b.z, this.pathS); this.pathS = on.d < 14 ? on.s : w.path.project(b.x, b.z).s;
    const cr = Math.max(this.convoy?.update(dt, b, this.pathS, this.site!.s, this.V.front) ?? 0, 0) || this.traffic.update(dt, b, this.pathS, { front: this.V.front, rear: this.V.rear }, this.trailerDiscs());
    if (cr > 1.2) { this.sound.crash(); this.rig.jolt(0.6); this.hurt('crash', clamp(cr / 6, 0.2, 1.6)); this.lose(BALANCE.trust.crash); this.cue('crash', true); this.feel(0.75); }
    if (b.hit > 2.2) { this.sound.crash(); this.rig.jolt(0.4); this.hurt('crash', clamp(b.hit / 9, 0, 1.2)); this.lose(BALANCE.trust.wall); this.cue(b.hit > 5 ? 'crash' : 'wall'); this.feel(clamp(b.hit / 9, 0.25, 0.7)); }
    if (b.tip > 0.62) { this.hurt('corner', (b.tip - 0.62) * dt * 14); if (b.tip > 0.72) this.cue('corner'); }
    if (b.tip > 1.02 && this.spillT <= 0) { this.spillT = BALANCE.spillHold; this.sound.crash(); this.hurt('spill', 1); this.cue('spill', true); }
    if (b.long < -7.2 && Math.abs(b.v) > 3 && !this.autoBrake) { this.hurt('brake', dt * 6); this.cue('brake'); }
    if (b.jack) { this.jackT += dt; if (this.jackT > 0.5) this.cue('jack'); } else this.jackT = 0;
    this.hardships(dt);
    const inMud = w.inMud(b.x, b.z); this.mudT = inMud ? this.mudT + dt : 0; if (this.mudT > 0.5 && this.mudT - dt <= 0.5) { this.cue('mud'); this.sound.splash(0.35); }
    if (!inMud && b.offroad > 0.5 && Math.abs(b.v) > 3) this.cue('offroad');
    if (w.rain) { const d = soak(this.items, dt * BALANCE.rain.soak * DIFFICULTY[this.save.settings.difficulty].damage, this.care); if (d > 0.0004 && Math.floor(this.seconds / 14) !== Math.floor((this.seconds - dt) / 14)) this.cue('rain'); }
    // تعليقات المكان: كل خط له كلامه
    const say = (s: number, c: Cue) => { if (this.lineSaid < s && this.pathS > s) { this.lineSaid = s; this.cue(c); } }; say(70, w.rain ? 'rain' : `at_${this.level.line}`); say(w.trip * 0.3, w.rain ? 'rain' : w.night ? 'night' : `at_${this.level.line}`);
    if (this.convoy && this.convoy.gap < 0) this.cue('convoyAhead');
    // الزمور
    const horn = this.input.horn; if (horn !== this.hornWas) { this.sound.horn(horn); this.hornWas = horn; if (horn) this.traffic.hear(b); } if (horn) { this.hornT += dt; if (this.hornT > 1.6) { this.cue('horn'); this.hornT = 0; } }
    // الملاحة
    const pr = this.nav.project(b.x, b.z, this.navS); this.navS = pr.s; this.offT = pr.d > 13 ? this.offT + dt : 0; if (this.offT > 1.5) { this.offT = 0; this.makeNav(); }
    const total = this.world.trip; if (!this.halfSaid && this.pathS > total * 0.5) { this.halfSaid = true; this.cue('half'); }
    if (!this.parkSaid && this.distance < 70) { this.parkSaid = true; this.cue('park', true); }
    this.stillT = Math.abs(b.v) < 0.3 ? this.stillT + dt : 0; if (this.stillT > 11 && this.distance > 15) { this.stillT = 4; this.cue('idle'); }
    this.crossings(dt);
    // الجيران يشوفون ويتذكرون
    const seen = this.folk.update(dt, b, horn); if (seen.greeted) { if (this.gifts < 5) { this.gifts++; this.trust = Math.min(100, this.trust + 0.8); } if (Math.random() < 0.5) this.cue('hello'); } if (seen.startled) { this.frights += seen.startled; this.lose(-2.5 * seen.startled); this.cue('startle'); }
    const hard = b.long < -5 && Math.abs(b.v) > 3, sk = (i: number, p: [number, number]) => this.marks.lay(i, p[0], p[1], hard && b.offroad < 0.3 && !w.rain && this.V.perk !== 'animal'), [tx, tz] = trailerAxle(b, this.V, this.T); this.halt = hard;
    for (const [i, l] of [0.72, -0.72].entries()) { sk(i, local(b.x, b.z, b.h, 0, l)); sk(i + 2, local(tx, tz, b.th, 0, l * 1.3)); }
    if (this.creakT > 0) this.creakT -= dt; else if (Math.abs(b.tRollV) + Math.abs(b.pitchV) > 0.22) { this.creakT = 0.5; this.sound.creak(clamp(Math.abs(b.tRollV) * 2, 0.3, 1)); }
    this.teach(dt);
    // الوصول
    const s = this.site!.pose, c = local(b.x, b.z, b.h, 1.4, 0), dx = c[0] - s.x, dz = c[1] - s.z, al = dx * s.dx + dz * s.dz, ac = dx * s.rx + dz * s.rz;
    const inside = Math.abs(al) < BALANCE.zone.along && Math.abs(ac) < BALANCE.zone.across;
    this.hold = inside && Math.abs(b.v) < BALANCE.zone.speed ? this.hold + dt : 0; this.ui.inZone = inside;
    if (this.hold > 0.7) this.startServe();
    const smoke = Math.abs(b.v) * (0.25 + b.offroad); if (Math.random() < smoke * dt * 3.2) this.puff(...trailerAxle(b, this.V, this.T), 0.8 + b.offroad);
  }
  /** ظروف «أيام صعبة»: سولار محسوب، وشبكة تقطع وترجع، وتعليق على ما نمرّ به. */
  protected hardships(dt: number) {
    const L = this.level, b = this.body, v = Math.abs(b.v), F = BALANCE.fuel;
    if (L.fuel && !this.extra && this.fuel > 0) {
      const was = this.fuel; this.fuel = Math.max(0, was - ((v * (F.calm + F.rush * (v / 12) ** 2)) / (this.world.trip * F.reach)) * 100 * dt);
      if (was > 45 && this.fuel <= 45) this.cue('fuel', true); if (!this.fuel) this.cue('fuelOut', true);
    }
    if (L.signal && !this.extra) {
      const on = this.seconds > 12 && (this.seconds - 12) % (F.off + F.on) < F.off; if (on !== this.noSignal) { this.noSignal = on; this.cue(on ? 'signal' : 'signalBack', true); }
      const q = on ? this.nav.nextTurn(this.navS) : null; if (q && q.dist < 60 && q.dist > 14 && Math.abs(this.navS + q.dist - this.turnAt) > 25) { this.turnAt = this.navS + q.dist; this.cue(q.dir > 0 ? 'turnLeft' : 'turnRight', true); }
    }
    for (const s of this.world.stations) if (s.s > this.passed && s.s - this.pathS < 14) { this.passed = s.s; if (s.s > this.pathS - 4) this.cue(L.moving && s.kind === 'move' ? 'moving' : `st_${s.kind}`); }
  }
  /** الوجبات تبرد طول الطريق، والعزل يبطّئها. */
  protected cool(dt: number) {
    if (this.level.aid !== 'hot' || this.extra) return; this.heat = Math.max(0, this.heat - BALANCE.heatLoss * this.care.cool * dt * (100 / 140 + this.heat / 350)); chill(this.items, this.heat, dt);
    if (!this.heatSaid && this.heat < HOT + 3) { this.heatSaid = true; this.cue('heat', true); }
  }
  /** مواصفات هذه اللحظة: الحمار يبطّئ إذا تعب، ويرتاح إذا وقف. لا يوجد أي زر يستعجله. */
  protected stride(dt: number): Vehicle {
    const wet = this.world.rain ? BALANCE.rain : null, dry = this.fuel > 0 ? this.V : { ...this.V, maxSpeed: BALANCE.fuel.limp, engine: this.V.engine * 0.7 }, base = wet ? { ...dry, grip: dry.grip * wet.grip, brake: dry.brake * wet.brake } : dry; if (this.V.perk !== 'animal') return base; const D = BALANCE.donkey, b = this.body, v = Math.abs(b.v);
    this.energy = clamp(this.energy + (v < 0.3 ? D.rest : -D.tire * (v / this.V.maxSpeed) * (0.8 + this.load.mass / this.V.cap * 0.6)) * dt, 0, 100); this.rig.tired = clamp(1 - this.energy / D.slow, 0, 1); if (this.energy < D.slow) this.cue('tired');
    const k = 1 - this.rig.tired * 0.5; return { ...base, maxSpeed: this.V.maxSpeed * k, engine: this.V.engine * (0.5 + k * 0.5) };
  }
  protected vibrate(ms: number, k = 0.3) { if (!this.save.settings.haptics) return; this.input.pad.rumble(k, k * 0.6, ms * 2); try { navigator.vibrate?.(ms); } catch { /* غير مدعوم */ } }
  /** كل خطوة تنتظر أن يجرّبها اللاعب فعلًا، ثم تختفي للأبد. */
  protected teach(dt: number) {
    if (this.lesson < 0) return; const b = this.body, i = this.input.read(), did = [b.v > 3, Math.abs(b.steer) > 0.12, i.brake > 0 || i.reverse > 0, this.input.horn || this.pathS > 150, this.pathS > 190][this.lesson]; if (did) this.learned += dt; if (this.learned > 0.35) { this.learned = 0; this.lesson++; this.sound.good(); }
    if (this.lesson > 4) { this.lesson = -1; this.save.taught = true; this.store(); }
  }
  /** لا يُدهس أحد: كل شخص يقترب من جسم المركبة يُزاح خطوة إلى الجنب. */
  protected avoid(p: Person) {
    const b = this.body, h = hitchPoint(b, this.V);
    if (Math.abs(p.x - b.x) > 11 || Math.abs(p.z - b.z) > 11) return;
    for (const [x, z, a, f, r, w] of [[b.x, b.z, b.h, this.V.front + 0.7, this.V.rear, this.V.width / 2 + 0.45], [h[0], h[1], b.th, 0, this.T.length + this.T.rear + 0.3, this.T.width / 2 + 0.45]] as const) {
      const dx = p.x - x, dz = p.z - z, u = dx * Math.sin(a) + dz * Math.cos(a), l = dx * Math.cos(a) - dz * Math.sin(a);
      if (u < f && u > -r && Math.abs(l) < w) { const o = (l >= 0 ? w : -w) - l; p.x += Math.cos(a) * o; p.z -= Math.sin(a) * o; }
    }
  }
  protected crossings(dt: number) {
    const b = this.body;
    for (const c of this.world.crossings) {
      const ds = c.s - this.pathS - this.V.front;
      if (c.state === 'wait' && (!this.convoy || this.convoy.s > c.s + 5 || this.convoy.s < c.s - 45) && ds < 48 && ds > 9 && this.state === 'drive') { const eta = ds / Math.max(0.5, b.v); if (eta > 3.4) c.state = 'cross'; else c.person.pose = 2; }
      if (c.state === 'cross') {
        const L = Math.hypot(c.to[0] - c.from[0], c.to[1] - c.from[1]), v = c.person.look === 'man' ? 1.7 : c.person.look === 'woman' ? 1.5 : 1.15; c.t = Math.min(1, c.t + (v * dt) / L); c.person.stride = 0.9; c.person.pose = 0;
        c.person.x = lerp(c.from[0], c.to[0], c.t); c.person.z = lerp(c.from[1], c.to[1], c.t); if (c.t >= 1) { c.state = 'done'; c.person.stride = 0; }
      }
    }
  }

  // ================= التوزيع
  protected get pace() { return crewPace(this.V, this.save.upgrades); }
  protected startServe() {
    if (this.extra) { this.body.v = 0; this.cue('extraDone', true); this.sound.stamp(); this.finish(); return; }
    if (this.V.perk === 'animal') { this.energy = Math.min(100, this.energy + BALANCE.donkey.drink); this.rig.tired = 0; }
    this.body.v = 0; this.hold = 0; const s = this.site!; const fams = families(this.level.seed, this.leg, this.level.stops[this.leg]!.families, this.level.aid);
    const r = rng(this.level.seed + this.leg * 7 + 1);
    this.q = fams.map((fam, i) => { const p = this.queueSpot(i), q = this.world.crowd.add(r, fam.look, p.x, p.z, p.h); return { fam, p: q }; });
    this.world.setZone(null); this.cardT = 0; this.lockT = 1.4 * this.pace; this.fetch = 0; this.camInit = false; if (this.cockpitView) { this.cockpitView = false; this.rig.cockpit(false); }
    s.crew.hamoudeh.stride = 0; this.set('serve'); this.cue('arrive', true); this.ui.card(null, 0, 0);
  }
  /** نقطة في إحداثيات الموقع: ‎+z نحو الشارع و‎+x عكس اتجاه السير. */
  protected siteAt(x: number, z: number) { const s = this.site!, p = s.pose, c = s.center; return { x: c[0] - p.dx * x - p.rx * z, z: c[1] - p.dz * x - p.rz * z }; }
  protected queueSpot(i: number) { const s = this.site!.pose, a = i === 0 ? this.siteAt(-1.6, 1.95) : this.siteAt(-1.75 - i * 0.95, 2.25 + (i % 2) * 0.12); return { ...a, h: i === 0 ? Math.atan2(s.rx, s.rz) : Math.atan2(-s.dx, -s.dz) }; }
  get family(): Family | null { return this.state === 'serve' && this.lockT <= 0 ? this.q[0]?.fam ?? null : null; }
  give(k: Rule) {
    const cur = this.q[0]; if (!cur || this.lockT > 0 || this.paused || !AID[this.level.aid].parcels.some((q) => q.rule === k)) return;
    const ok = cur.fam.want === k; this.served++; if (ok) { this.correct++; this.lose(BALANCE.trust.correct); this.sound.stamp(); this.sound.good(); this.cue('right', true, 'samar'); } else { this.seconds += 3; this.sound.bad(); this.cue(this.level.aid === 'milk' ? 'wrongMilk' : cur.fam.want === 'diabetic' ? 'missedDiabetic' : k === 'infant' ? 'wrongInfant' : k === 'diabetic' ? 'wrongDiabetic' : 'wrong', true, 'samar'); }
    this.lockT = (ok ? 0.85 : 1.9) * this.pace; this.ui.stamp(ok, k, cur.fam.want);
  }
  protected stepServe(dt: number) {
    this.seconds += dt; this.cool(dt * 0.6); const card = DIFFICULTY[this.save.settings.difficulty].card;
    // حمودة وليان ينقلان من المقطورة إلى الطاولة
    this.fetch += (dt * 0.34) / this.pace; for (const [i, p] of [this.site!.crew.hamoudeh, this.site!.crew.layan].entries()) { const t = (this.fetch + i * 0.5) % 1, out = t < 0.5, k = out ? t * 2 : 2 - t * 2, a = this.siteAt(1.3 + i * 0.7, 1.9), h = hitchPoint(this.body, this.V), e = local(h[0], h[1], this.body.th, -4.2 + i * 1.2, -1.75), x0 = p.x, z0 = p.z; p.x = lerp(a.x, e[0], k); p.z = lerp(a.z, e[1], k); if (Math.hypot(p.x - x0, p.z - z0) > 1e-4) p.h = Math.atan2(p.x - x0, p.z - z0); p.stride = 0.9; p.pose = out ? 0 : 1; p.visible = Math.hypot(p.x - this.camera.position.x, p.z - this.camera.position.z) > 2.6; } // لا يمر ملاصقًا للكاميرا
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
  protected endServe() {
    const left = this.level.stops.length - this.leg, on = this.items.filter((i) => i.placed).sort((a, b) => b.z - a.z || b.y - a.y); on.slice(0, Math.ceil(on.length / left)).forEach((i) => (i.placed = false)); this.rig.syncCargo(this.items); this.weigh((left - 1) / left);
    for (const c of Object.values(this.site!.crew)) { c.stride = 0; c.pose = c === this.site!.crew.samar ? 0 : 2; }
    this.leg++; this.camInit = false;
    if (this.leg < this.level.stops.length) { this.nextLeg(); this.set('drive'); this.cue(this.V.perk === 'animal' ? 'drink' : 'next', true); } else if (spoiled(this.items)) { this.leg = this.level.stops.length - 1; this.set('extra'); } else this.finish();
  }
  /** الأصناف التالفة حسب النوع، والمخزن يجهّز بدلها. */
  get losses(): [ItemKind, number][] { const m = new Map<ItemKind, number>(); for (const i of this.items) if (i.health < 0.45) m.set(i.kind, (m.get(i.kind) ?? 0) + 1); return [...m]; }
  /** رحلة تكميلية تُلعب: من نقطة تعبئة قريبة إلى آخر محطة، والوقت ماشي. */
  startExtra() {
    this.extra = true; this.spare = makeItems(Object.fromEntries(this.losses)); if (this.isTank) for (const i of this.spare) i.placed = true; else autoArrange(this.spare); this.rig.syncCargo(this.spare); this.load = this.isTank ? tankLoad(0.6) : loadOf(this.spare);
    const last = this.world.sites[this.leg]!, s = Math.max(9, last.s - 230), p = this.world.lane(s); this.body = newBody(p.x, p.z, p.h); this.prev = { ...this.body }; this.pathS = s; this.camInit = false; this.halfSaid = true;
    for (const c of Object.values(last.crew)) { c.stride = 0; c.pose = 2; } this.traffic.reset(s); this.convoy?.reset(Math.min(s + BALANCE.convoy.gap, last.s + 17)); this.nextLeg(); this.set('drive'); this.cue('extra', true);
  }
  /** البديل عن الرحلة: حمودة يوصلها، بوقت أطول. */
  sendExtra() { this.sent = true; this.finish(); }
  protected finish() {
    const bad = spoiled(this.items), d = DIFFICULTY[this.save.settings.difficulty]; if (this.sent) this.seconds += BALANCE.supplementaryTrip.trip + bad * BALANCE.supplementaryTrip.item;
    const sc = score({ condition: condition(this.items), correct: this.correct, served: this.served, trust: this.trust, seconds: this.seconds, par: fairPar(this.level.parTime, this.V) * (1 + this.help * 0.1), timed: d.timed });
    const nx = LINE_IDS[LINE_IDS.indexOf(this.level.line) + 1], was = !nx || lineOpen(nx, this.save), old = this.save.stars[this.level.id], had = this.save.medals[this.level.id] ?? [], medals = ([['clean', condition(this.items) >= 0.95], ['sure', this.served > 0 && this.correct === this.served], ['kind', this.trust >= 97 && !this.frights]] as [Medal, boolean][]).filter(([, y]) => y).map(([m]) => m), fresh = medals.filter((m) => !had.includes(m)), earned = Math.max(0, sc.points - (old?.best ?? 0) * 2) + fresh.length * BALANCE.medal; this.save.points += earned; if (fresh.length) this.save.medals[this.level.id] = [...had, ...fresh];
    if (sc.stars >= 2) delete this.save.tries[this.level.id]; else this.save.tries[this.level.id] = Math.min(9, (this.save.tries[this.level.id] ?? 0) + 1); this.save.taught = true;
 this.save.stars[this.level.id] = { stars: Math.max(old?.stars ?? 0, sc.stars), best: Math.max(old?.best ?? 0, sc.total) }; this.store();
    this.leg = this.level.stops.length - 1; this.set('report'); this.ui.report({ ...sc, spoiled: bad, seconds: this.seconds, served: this.served, correct: this.correct, earned, opened: !was && lineOpen(nx, this.save), medals, fresh }); this.sound.win();
  }

  // ================= العرض
  protected puff(x: number, z: number, s: number) { if (this.world.rain && Math.abs(this.body.v) < 4) return; // في المطر: رذاذ من العجلات
    const p = this.puffs[this.puffI++ % this.puffs.length]!; Object.assign(p, { x: x + Math.random() - 0.5, y: 0.25, z: z + Math.random() - 0.5, t: 0, s, vx: (Math.random() - 0.5) * 0.7, vz: (Math.random() - 0.5) * 0.7 }); }
  protected stepPuffs(dt: number) { for (const p of this.puffs) if (p.t < 2) { p.t += dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += dt * 0.45; } }
  resize() {
    const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.tier.pixel) * this.gov.scale); this.renderer.setSize(w, h, false); if (this.post) { const d = this.renderer.getDrawingBufferSize(new THREE.Vector2()); this.post.size(d.x, d.y); } this.camera.aspect = w / h;
    this.camera.fov = w < h ? 68 : 54; this.camera.clearViewOffset();
    // إزاحة المشهد بعيدًا عن لوحة الواجهة في شاشات التحميل والتوزيع والقائمة
    const port = w < h, f = { loading: port ? [0, 0.265] : [-0.17, 0], serve: port ? [0, 0.22] : [-0.17, 0.02], menu: port ? [0, 0.16] : [-0.17, 0], book: port ? [0, 0] : [-0.2, 0], extra: port ? [0, 0] : [-0.2, 0], garage: port ? [0, 0.27] : [-0.17, 0], paper: port ? [0, 0] : [-0.2, 0], diary: port ? [0, 0] : [-0.2, 0], report: port ? [0, 0] : [-0.2, 0], drive: [0, 0], street: port ? [0, 0.2] : [-0.17, 0], dig: port ? [0, 0.16] : [-0.1, 0], reveal: [0, 0] }[this.state];
    // في الإنجليزية تنتقل اللوحة إلى اليسار، فينزاح المشهد إلى الجهة المقابلة
    const dir = lang === 'en' ? 1 : -1; if (f[0] || f[1]) this.camera.setViewOffset(w, h, dir * f[0]! * w, f[1]! * h, w, h);
    this.camera.updateProjectionMatrix();
  }
  protected aim(p: THREE.Vector3, t: THREE.Vector3, rate: number, dt: number) { if (!this.camInit) { this.camP.copy(p); this.camT.copy(t); this.camInit = true; } const k = 1 - Math.exp(-rate * dt); this.camP.lerp(p, k); this.camT.lerp(t, k); this.camera.position.copy(this.camP); this.camera.lookAt(this.camT); }
  protected updateCamera(b: Body, dt: number) {
    const port = innerWidth < innerHeight, at = (o: THREE.Object3D, x: number, y: number, z: number) => o.localToWorld(new THREE.Vector3(x, y, z)); this.rig.group.updateMatrixWorld(true);
    if (!['loading', 'drive', 'serve'].includes(this.state)) {
      this.menuT += dt * (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1); const nose = this.state === 'garage' && this.front, a = (nose ? 0.62 : 2.5) + Math.sin(this.menuT * 0.12) * 0.28, R = (port ? 11.5 : 9.2) + (nose ? (port ? -1.5 : -1) : 0) + this.V.cam; this.aim(new THREE.Vector3(...(() => { const p = local(b.x, b.z, b.h, (nose ? this.V.front * 0.4 : -1.6) + Math.cos(a) * R, Math.sin(a) * R * 0.72); return [p[0], 2.1, p[1]] as const; })()), nose ? at(this.rig.truck, 0, 0.95 + this.V.cam * 0.4, this.V.front * 0.3) : at(this.rig.truck, -0.5, 1.25, -1.4), 4, dt);
    } else if (this.state === 'loading') { const k = port ? 1.62 : 1.06; this.aim(at(this.rig.trailer, 0, 4.7 * k, -2.75 - 3 * k), at(this.rig.trailer, 0, 0.75, -2.75), 5, dt); }
    else if (this.state === 'serve') { const e = this.siteAt(port ? 3.6 : 3.2, port ? 6.4 : 5.6), t = this.siteAt(-2.4, 1.3); this.aim(new THREE.Vector3(e.x, 2.15, e.z), new THREE.Vector3(t.x, 1.15, t.z), 5, dt); }
    else if (this.cockpitView) { this.look = damp(this.look, b.steer * 3.2, 4, dt); const e = this.rig.eye(this.look); this.camera.position.copy(e.p); this.camera.lookAt(e.t); }
    else {
      this.orbit = damp(this.orbit, this.input.behind ? Math.PI : -this.input.look * 1.9, this.input.behind || Math.abs(this.orbit) > 2 ? 16 : 6, dt); const turn = Math.abs(this.orbit) > 0.03;
      const h = b.h - wrap(b.h - b.th) * 0.55 + this.orbit, back = (port ? 13.2 : 12.2) + Math.abs(b.v) * 0.12, up = (port ? 5.6 : 4.5) + this.V.cam * 0.6, side = 0.0;
      const p = local(b.x, b.z, h, -back + 1, side), t = turn ? local(b.x, b.z, h, 2, 0) : local(b.x, b.z, b.h, 6 + b.v * 0.35, b.steer * 3); const q = this.world.roads.nearest(p[0], p[1]);
      if (q && q.d > 2.2) { const l = q.d + q.hw, k = (q.d - 2.2) / l; p[0] += (q.x - p[0]) * k; p[1] += (q.z - p[1]) * k; }
      this.aim(new THREE.Vector3(p[0], up, p[1]), new THREE.Vector3(t[0], 1.3, t[1]), turn ? 12 : 5.5, dt);
    }
    // السرعة توسّع المجال قليلًا، والهزّة موجة ناعمة تخمد لا قفزات عشوائية
    const calm = !this.save.settings.shake || this.still.matches, drive = this.state === 'drive'; this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const f = drive && !calm ? clamp((Math.abs(b.v) - 4) / 11, 0, 1) * 7 : 0, was = this.fov; this.fov = damp(this.fov, f, 2.2, dt); if (Math.abs(this.fov - was) > 1e-3) { this.camera.fov = (port ? 68 : 54) + this.fov; this.camera.updateProjectionMatrix(); }
    if (drive && !calm) { this.lens2 += dt; const T = this.lens2, k = this.trauma ** 2 + clamp(Math.abs(b.v) / 15, 0, 1) * (0.02 + b.offroad * 0.05), n = (a: number, c: number) => Math.sin(T * a + c) * 0.6 + Math.sin(T * a * 2.3 + c * 3) * 0.4; this.camera.position.y += n(31, 1) * k * 0.16; this.camera.rotateZ(n(23, 4) * k * 0.02); this.camera.rotateX(n(27, 7) * k * 0.014); }
  }
  protected lerpBody(a: number): Body { const p = this.prev, b = this.body, o = { ...b }; for (const k of ['x', 'z', 'steer', 'roll', 'pitch', 'tRoll', 'tPitch'] as const) o[k] = lerp(p[k], b[k], a); o.h = p.h + wrap(b.h - p.h) * a; o.th = p.th + wrap(b.th - p.th) * a; return o; }
  frame(dt: number) {
    if (this.lost) return; this.retune(); if (this.paused) { if (this.idle++ % 6) return; } else this.idle = 0; // في الإيقاف: عشر صور بالثانية تكفي وتوفّر البطارية
    const run = !this.paused; const real = dt; if (this.stop > 0) { this.stop -= dt; dt *= 0.12; }
    if (run) { this.acc = Math.min(this.acc + dt, 0.12); while (this.acc >= STEP) { this.step(); this.acc -= STEP; } }
    const b = this.lerpBody(run ? this.acc / STEP : 1); this.rig.pose(b, run ? dt : 0);
    // أبو العبد واقف على الدرجة الخلفية
    const L = DECK.front - 5 * DECK.cellL - 0.12, standing = this.state !== 'serve' && this.state !== 'loading';
    if (standing) { const p = this.rig.trailer.localToWorld(new THREE.Vector3(-0.32, 0.55, L - 0.3)); this.abu.x = p.x; this.abu.y = p.y; this.abu.z = p.z; this.abu.h = b.th; this.abu.tilt = b.tRoll; this.abu.pose = 0; }
    else if (this.state === 'loading') { const p = local(...hitchPoint(b, this.V), b.th, -5.6, 2.1); this.abu.x = p[0]; this.abu.z = p[1]; this.abu.y = 0; this.abu.h = b.th - 0.7; this.abu.tilt = 0; }
    else { const p = this.siteAt(0.6, 1.7); this.abu.x = p.x; this.abu.z = p.z; this.abu.y = 0; this.abu.tilt = 0; this.abu.pose = 2; this.abu.h = this.q[0] ? Math.atan2(this.q[0].p.x - p.x, this.q[0].p.z - p.z) : 0; }
    this.updateCamera(b, Math.min(dt, 0.1)); this.shine(b); this.hearing(real);
    for (const m of [this.world.rain, this.world.motes]) if (m) ((m.material as THREE.ShaderMaterial).uniforms.eye!.value as THREE.Vector3).copy(this.camera.position);
    if (!this.still.matches) breezeT.value = (breezeT.value + Math.min(dt, 0.1) * (this.world.rain ? 1.9 : 1)) % 3600;
    if (this.beam) { const p = local(b.x, b.z, b.h, this.V.front - 0.1, 0), t = local(b.x, b.z, b.h, this.V.front + 15, b.steer * 4); this.beam.position.set(p[0], 1.05, p[1]); this.beam.target.position.set(t[0], -0.2, t[1]); this.beam.target.updateMatrixWorld(); if (this.shaft) { this.shaft.position.copy(this.beam.position); this.shaft.rotation.set(0.085, b.h + b.steer * 0.27, 0, 'YXZ'); this.shaft.visible = !this.cockpitView; } }
    if (this.frames++ % 8 === 0) { this.seaD = this.world.shore(b.x, b.z); this.sound.ambience(this.seaD); this.world.props.update(this.camera.position.x, this.camera.position.z, this.tier.range); this.world.haze(this.camera.position, LIGHT[this.level.timeOfDay].fogD); }
    this.traffic.render(this.view()); this.drawDust(); this.drawChevrons();
    const inp = this.input.read(); this.sound.brakes(this.state === 'drive' && run ? Math.abs(b.v) : 0, -b.long, this.halt && this.state === 'drive' && run && Math.abs(b.v) > 2); this.sound.engine(b.v, this.state === 'drive' ? Math.max(inp.gas, inp.reverse * 0.6) : 0, b.offroad, this.state === 'drive' && run, dt);
    if (this.cockpitView && this.state === 'drive' && this.tier.mirrors) this.rig.renderMirror(this.renderer, this.scene);
    this.renderer.info.reset(); this.present(dt, run);
    this.ui.frame(this, dt); if (run) this.gov.frame(real);
  }
  /** يرسم المشهد: مباشرة على الأجهزة الخفيفة، أو عبر تمريرات الإخراج. */
  /** عمق المجال في اللحظات الهادئة فقط: أثناء القيادة كل شيء واضح. */
  protected lens() { const on = ['menu', 'garage', 'serve', 'loading'].includes(this.state); return { focus: this.camP.distanceTo(this.camT) + (this.state === 'serve' ? 5 : 4), soft: on ? 0.75 : 0 }; }
  /** أضواء الفرامل والغمّازات، ومصابيح الليل للجميع. */
  protected shine(b: Body) {
    const L = this.lamps, q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), night = !!LIGHT[this.level.timeOfDay].night, dim = night || !!this.world.rain, v = this.camera.position; L.begin();
    if (this.state === 'drive') { const inp = this.input.read(), on = inp.brake > 0 || this.autoBrake || (inp.reverse > 0 && b.v > 0.4) || Math.abs(b.v) < 0.2, hp = hitchPoint(b, this.V); q.setFromAxisAngle(up, b.th + Math.PI); if (on || dim) for (const s of [0.82, -0.82]) { const p = local(hp[0], hp[1], b.th, -(this.T.length + this.T.rear) - 0.06, s); L.add(p[0], 0.62, p[1], on ? 0.62 : 0.4, 0xff2a16, on ? 1.5 : 0.5, q); } }
    for (const c of this.traffic.cars) {
      if (c.kind === 'cart' || Math.hypot(c.x - v.x, c.z - v.z) > 95) continue; const w = c.kind === 'tuktuk' ? 0.45 : 0.68, y = c.kind === 'van' ? 0.85 : 0.72, len = c.len + 0.04, blink = (c.yield > 0 || c.back > 0) && this.world.t % 0.8 < 0.42;
      q.setFromAxisAngle(up, c.h + Math.PI); for (const s of [w, -w]) { const p = local(c.x, c.z, c.h, -len, s); if (c.brake || dim) L.add(p[0], y, p[1], c.brake ? 0.55 : 0.36, 0xff2a16, c.brake ? 1.3 : 0.45, q); if (blink) L.add(p[0], y + 0.04, p[1], 0.5, 0xff9a1e, 1.3, q); }
      if (dim || blink) { q.setFromAxisAngle(up, c.h); for (const s of [w, -w]) { const p = local(c.x, c.z, c.h, len, s); if (dim) L.add(p[0], y, p[1], night ? 1 : 0.6, 0xffe2b0, night ? 1.6 : 0.8, q); if (blink) L.add(p[0], y, p[1], 0.5, 0xff9a1e, 1.3, q); } }
    }
    L.end();
  }
  /** الأذن عند الكاميرا: سيارات وزمامير وخطوات من مواضعها، وصدى حسب ضيق المكان. */
  protected hearing(dt: number) {
    const e = this.camera.matrixWorld.elements, c = this.camera.position, l = Math.hypot(e[8]!, e[10]!) || 1, R = this.world.roads, n = R.nearest(c.x, c.z), hum = THEMES[this.level.line].hum, live = !this.paused && !['menu', 'garage', 'book', 'paper', 'diary'].includes(this.state);
    this.walls = damp(this.walls, (hum === 'city' || hum === 'market' ? 1 : 0.25) * clamp(1.25 - (n?.hw ?? 6) / 9, 0.12, 1), 1, dt); this.sound.listen(c.x, c.y, c.z, -e[8]! / l, -e[10]! / l, this.walls);
    this.sound.heat = this.state === 'drive' ? clamp(0.18 + Math.abs(this.body.v) / 16 + (this.distance < 120 ? 0.25 : 0), 0, 0.9) : this.state === 'serve' ? 0.45 : this.state === 'loading' ? 0.6 : 1;
    const near = live ? this.traffic.cars.map((q) => ({ q, d: Math.hypot(q.x - c.x, q.z - c.z) })).filter((q) => q.d < 70).sort((a, b) => a.d - b.d).slice(0, 4) : [];
    this.sound.cars(near.map(({ q }) => { const mx = (q.x + c.x) / 2, mz = (q.z + c.z) / 2, m = R.nearest(mx, mz); return { x: q.x, z: q.z, v: q.v, low: q.kind === 'cart' ? 0 : q.kind === 'tuktuk' ? 1.7 : q.kind === 'van' ? 0.85 : 1.1, shut: !m || m.d > m.hw + 5 }; }));
    for (const h of this.traffic.honks.splice(0)) if (live) this.sound.honk(h.x, h.z, h.kind);
    if (!live) return; for (const k of this.world.walkers) { const p = k.p, d = Math.hypot(p.x - c.x, p.z - c.z); if (d > 14 || !p.visible || p.stride <= 0) continue; const s = Math.floor(p.phase / Math.PI); if (this.steps.get(p) !== s) { this.steps.set(p, s); this.sound.step(p.x, p.z, hum === 'sea' || hum === 'farm'); } }
  }
  protected present(dt: number, run: boolean) {
    const r = this.renderer, count = () => { this.drawn = { calls: r.info.render.calls, triangles: r.info.render.triangles }; };
    if (!this.post) { r.render(this.scene, this.camera); count(); return; }
    const L = LIGHT[this.level.timeOfDay], rays = { dawn: 0.17, morning: 0.09, noon: 0.1, sunset: 0.2, night: 0, overcast: 0 }[this.level.timeOfDay] * (this.world.rain ? 0 : 1);
    this.post.scene(this.scene, this.camera); count();
    this.post.finish(this.camera, { sun: this.world.sun.userData.dir as THREE.Vector3, sunColor: this.world.sun.color, rays: L.night ? 0 : rays, blur: this.state === 'drive' && run && !this.still.matches ? 0.55 : 0, wet: this.world.rain ? 1 : 0, ...this.lens(), clouds: L.night || this.world.rain ? 0 : this.level.timeOfDay === 'noon' || this.level.timeOfDay === 'morning' ? 0.3 : 0.12, contact: L.night || this.world.rain ? 0 : 1, truck: this.rig.truck, trailer: this.rig.trailer, front: this.V.front, back: -3 }, dt);
  }
  protected drawDust() { const m = new THREE.Matrix4(), s = new THREE.Vector3(), t = new THREE.Vector3(); this.puffs.forEach((p, i) => { const k = p.t < 2 ? Math.sin((p.t / 2) * Math.PI) * (0.7 + p.t * 1.5) * p.s : 0; m.compose(t.set(p.x, p.y, p.z), this.camera.quaternion, s.setScalar(k)); this.dust.setMatrixAt(i, m); }); this.dust.instanceMatrix.needsUpdate = true; }
  protected drawChevrons() {
    this.chev.visible = this.state === 'drive' && !(this.noSignal && this.distance > 60); if (!this.chev.visible) return;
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
  /** اتجاه الكاميرا لاستبعاد من خلفها؛ والمرايا تحتاج الجميع. */
  protected view() { const all = this.cockpitView && this.tier.mirrors, e = this.camera.matrixWorld.elements, dx = -e[8]!, dz = -e[10]!, l = Math.hypot(dx, dz) || 1; return { x: e[12]!, z: e[14]!, dx: dx / l, dz: dz / l, all }; }
  get cars(): { x: number; z: number }[] { return this.convoy ? [...this.traffic.cars, this.convoy] : this.traffic.cars; }
  get stats() { return { ...this.drawn, tier: this.tier.id, post: !!this.post }; }
  get minimap() { return { roads: this.world.roads, nav: this.nav, body: this.body, site: this.site }; }
  /** بعد استيراد حفظ أو تغيير السائق. */
  refreshRig() { this.equip(this.save.pick.vehicle, this.trailerId, true); this.showcase(); }
  dispose() { this.renderer.dispose(); this.sound.stop(); }
}
