import * as THREE from 'three';
import type { Sound } from '../core/audio';
import { clamp, damp } from '../core/math';
import type { Save } from '../core/save';
import type { Cue, Speaker } from '../data/dialogue';
import type { LineId } from '../data/lines';
import { damage, dropLayer, GRID, makeItems, place, SPOILED, type Item } from '../gameplay/cargo';
import { Game, type LoadLevel } from '../gameplay/game';
import { cellPos, itemGeometry } from '../vehicles/models';
import { hitchPoint, local, newBody, type Body } from '../vehicles/physics';
import { allDone, buy, cargoOf, fresh, here, hire, JOBS, open, repair, scoopInto, settle, SOFT, store, streetOpen, type Bill, type FirmId, type Hara, type JobId, type TouchId } from './rules';
import { Street } from './street';
import { LINES, MOMENTS, QUIRK_LINES, quirkOf, TEXT, type Moment } from './text';
import type { HaraUI } from './ui';

/** أقصى ارتفاع للدلو فوق المقطورة قبل الرمي. */
const LIFT = 2.5, SHOW = 7.5, /** الهوا بيسحب البلالين والطيارة فوق هالسرعة (م/ث) */ GUST = 9.7;
/** حمولة هربت: تطير أو تتدحرج، ثم تختفي. */
interface Runaway { m: THREE.Mesh; v: THREE.Vector3; t: number; fly: boolean }
type Scene = { kind: 'build' | 'tip' | 'gift'; t: number; dur: number; n: number; bill: Bill | null };

/** «نعمّرها»: نفس القيادة والعالم، وفوقهما جرّافة وإعمار بدل التوزيع. */
export class Haul extends Game {
  declare protected ui: HaraUI;
  job: JobId = 'rubble'; street!: Street; bill: Bill | null = null; focus: JobId | 'all' = 'all';
  /** الجرّافة: موقع الدلو على طول المقطورة 0..4، ومرحلة الحركة */ swing = { row: 0, t: 0, drop: 0 };
  private scene2: Scene | null = null; private pickT = 0; private lineI = new Map<string, number>();
  private quirkT = 0; private restT = 0; private gone = new Set<number>(); private away: Runaway[] = []; private honked = false; private skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  constructor(canvas: HTMLCanvasElement, fetchLevel: LoadLevel, save: Save, readonly hara: Hara, ui: HaraUI, sound: Sound) { super(canvas, fetchLevel, save, ui, sound); }
  /** تقدّم اللعبة الأخرى لا يُمسّ: هذه التجربة تحفظ في مفتاحها وحده. */
  protected override store() { store(this.hara); }
  protected override teach() { /* لا درس هنا: أول مشوار قصير، والتلميحات على الشاشة */ }

  get st() { return here(this.hara); }
  get quirk() { return this.job === 'odd' ? quirkOf(this.hara.cur) : null; }
  /** 0 قطعة البيت، و1 قطعة الساحة. */
  private get lot() { return this.job === 'plot' ? 1 : 0; }
  async start(msg?: (p: number, t?: string) => void) {
    await this.open(`hara-${this.hara.cur}` as unknown as Parameters<Game['open']>[0], msg); this.street?.dispose();
    this.street = new Street(this.world, this.hara.cur, this.st.evening, this.tier.shadow > 0); this.scene.add(this.street.group); this.street.refresh(this.hara); this.toStreet(); if (!this.st.before) { this.st.before = this.shot(720, 405, 0.74); } this.store();
  }
  private get truckId() { return this.hara.firm.includes('truck') ? 'truck' as const : 'pickup' as const; }
  override refreshRig() { this.equip(this.truckId, 'open', true); }
  /** يوقف المركبة على مسافة من المسار. */
  private parkAt(s: number) { const p = this.world.lane(s); this.body = newBody(p.x, p.z, p.h); this.prev = { ...this.body }; this.pathS = s; this.camInit = false; this.traffic.reset(s); }

  // ---- الشارع: لوحة الطلبيات
  toStreet() {
    this.paused = false; this.sound.suspend(false); this.level.cargo = {}; this.equip(this.truckId, 'open'); this.resetRun(); this.street.reach(false); this.parkAt(this.world.sites[0]!.s - 27);
    this.sweep(); const d = this.st.done; this.focus = allDone(this.st) ? (d.odd ? 'all' : 'odd') : d.rubble ? (d.house ? 'plot' : 'house') : 'rubble'; this.set('street');
  }
  gaze(j: JobId | 'all') { if (this.focus !== j) { this.focus = j; this.sound.tap(); } }
  take(j: JobId) {
    if (!open(this.hara, j)) return; this.job = j; this.bill = null; this.sweep(); this.level.cargo = cargoOf(this.hara.cur, j); this.equip(this.truckId, 'open'); this.resetRun(); this.last.clear();
    if (j === 'rubble') {
      this.items = makeItems({ rubble: this.st.left }); this.rig.syncCargo(this.items); this.parkAt(this.world.sites[0]!.s); this.swing = { row: 0, t: 0, drop: 0 }; this.weigh(); this.set('dig'); this.moment('dig', 'abuAbed');
    } else { this.toLoading(); this.moment('load', 'umKhalil'); }
  }
  buyTouch(t: TouchId) { if (!buy(this.hara, t)) return; this.store(); this.sound.stamp(); this.sound.good(); this.street.refresh(this.hara); this.focus = t === 'mural' ? 'plot' : t === 'tea' ? 'house' : 'all'; this.ui.show('street', this); }
  hireFirm(f: FirmId) { if (!hire(this.hara, f)) return; this.store(); this.sound.stamp(); this.sound.good(); if (f === 'truck') this.equip('truck', 'open'); if (f === 'partner') { this.street.refresh(this.hara); this.focus = 'all'; } this.ui.show('street', this); }
  /** ينتقل إلى شارع آخر من الخريطة. */
  async travel(l: LineId) { if (this.busy || l === this.hara.cur || !streetOpen(this.hara, l)) return; const from = this.hara.cur; this.busy = true; this.ui.wait(true); try { this.hara.cur = l; await this.start(); if (!this.st.done.rubble) this.moment('arrive', 'abuAbed'); } catch (e) { console.warn(e); this.hara.cur = from; this.store(); this.ui.fatal('load'); } finally { this.busy = false; this.ui.wait(false); } }
  fixAll() { if (!repair(this.hara)) return; this.store(); this.sound.good(); this.street.refresh(this.hara); this.ui.show('street', this); }
  paint(i: number) { this.st.awning = i; this.store(); this.sound.tap(); if (this.st.done.house) { this.street.refresh(this.hara); this.focus = 'house'; } this.ui.show('street', this); }
  /** السهرة أو النهار: يُعاد فتح الشارع بإضاءة أخرى. */
  async evening(on: boolean) { if (this.busy || !allDone(this.st)) return; this.busy = true; this.ui.wait(true); try { this.st.evening = on; if (on) this.st.party = true; this.store(); await this.start(); this.focus = 'all'; if (on) { this.sound.win(); this.moment('party', 'abuAbed'); } } catch (e) { console.warn(e); this.ui.fatal('load'); } finally { this.busy = false; this.ui.wait(false); } }
  async restart() { if (this.busy) return; this.busy = true; this.ui.wait(true); try { const old = this.hara.st, n = fresh(); for (const l of Object.keys(old) as LineId[]) n.st[l].before = old[l].before; Object.assign(this.hara, n); this.store(); await this.start(); } catch (e) { console.warn(e); this.ui.fatal('load'); } finally { this.busy = false; this.ui.wait(false); } }

  // ---- الجرّافة
  override get weight() { return this.state === 'dig' ? Math.round(this.load.mass) : super.weight; }
  get scooped() { return this.items.filter((i) => i.placed).length; }
  /** الدلو فوق الصف الأقرب الآن. */
  get row() { return clamp(Math.round(this.swing.row), 0, GRID.l - 1); }
  drop() {
    const s = this.swing; if (this.state !== 'dig' || s.drop > 0 || this.scooped >= this.items.length) return; const it = scoopInto(this.items, this.row); if (!it) return; if (this.hara.firm.includes('digger')) scoopInto(this.items, this.row);
    s.drop = 1; this.sound.put(true); this.sound.rattle(0.7, 4); this.rig.jolt(0.25); this.feel(0.16); this.rig.syncCargo(this.items); this.street.heap(this.st.left - this.scooped); this.weigh();
    const c = this.rig.trailer.localToWorld(new THREE.Vector3(...cellPos(it.x, it.y, it.z))); for (let i = 0; i < 5; i++) this.puff(c.x, c.z, 0.6); this.ui.dig(this); if (this.weight > this.V.cap) this.moment('digFull', 'abuAbed', true);
  }
  private stepDig(dt: number) { const s = this.swing; if (s.drop > 0) { s.drop = Math.max(0, s.drop - dt * 1.25); return; } s.t += dt * (this.still.matches ? 0.28 : 0.46); const k = s.t % 2; s.row = (k < 1 ? k : 2 - k) * (GRID.l - 1); }

  // ---- المشوار
  override startDrive() {
    if (this.job === 'rubble') { this.items = this.items.filter((i) => i.placed); if (!this.items.length) return; this.rig.syncCargo(this.items); } else if (!this.allPlaced) return;
    this.street.reach(false); this.selected = null; this.rig.showGhost(null); this.weigh(); this.hara.kg += this.weight; this.leg = JOBS[this.job].leg; this.nextLeg(); this.camInit = false; this.lesson = -1; this.gone.clear(); this.quirkT = 0; this.restT = 9; this.honked = this.input.horn; this.set('drive'); this.cue(this.weight > this.V.cap * 1.05 ? 'heavy' : 'start', true);
  }
  // ---- طبع الحمولة الغريبة
  protected override hurt(type: Parameters<typeof damage>[1]['type'], force: number) {
    const F = this.hara.firm, soft = (type === 'bump' && F.includes('springs')) || ((type === 'corner' || type === 'brake' || type === 'spill') && F.includes('straps')) ? SOFT : 1, easy = this.hara.cur === 'rimal' ? 0.72 : 1; super.hurt(type, force * soft * easy); if (this.state !== 'drive') return;
    const q = this.quirk, hit = type === 'bump' || type === 'crash', turn = type === 'corner' || type === 'brake' || type === 'spill'; if (!q || force < (hit ? 0.22 : 0.003)) return;
    if (q === 'chime' && hit) this.react(() => this.sound.chime(1 + Math.floor(Math.random() * 3)), 2.4); if (q === 'bees' && hit) this.react(() => this.sound.buzz()); if ((q === 'sway' || q === 'slosh' || q === 'bulky' || q === 'roll') && (turn || type === 'crash')) this.react(() => { if (q === 'slosh') this.sound.splash(0.5); else this.sound.creak(1); }); this.flee();
  }
  /** صوت وتعليق، بلا إلحاح. */
  private react(sound: () => void, gap = 5) { if (this.quirkT > 0) return; this.quirkT = gap; sound(); const l = QUIRK_LINES[this.quirk!], n = this.lineI.get('quirk') ?? 0; if (this.cueT > 1.2) return; this.lineI.set('quirk', n + 1); this.cueT = 3.2; this.ui.say('abuAbed', l[n % l.length]!); }
  /** ما تعب من البطيخ والحمام والبلالين يترك المقطورة أمام عينك. */
  private flee() {
    const q = this.quirk; if (q !== 'roll' && q !== 'horn' && q !== 'wind') return; if (this.items.length < 2) return; let any = false; this.rig.group.updateMatrixWorld(true);
    for (const i of this.items) { if (!i.placed || i.health >= SPOILED || this.gone.has(i.id)) continue; this.gone.add(i.id); any = true; const m = new THREE.Mesh(itemGeometry(i.kind), this.skin), s = Math.random() < 0.5 ? 1 : -1; m.position.copy(this.rig.trailer.localToWorld(new THREE.Vector3(...cellPos(i.x, i.y, i.z)))); this.scene.add(m); const h = this.body.th + (s * Math.PI) / 2, fly = q !== 'roll'; this.away.push({ m, v: new THREE.Vector3(Math.sin(h) * 2.2, fly ? 2.6 : 2, Math.cos(h) * 2.2), t: 0, fly }); }
    if (any) { this.show2(); if (q === 'horn') this.sound.flutter(); }
  }
  /** المقطورة ترسم الباقي فقط. */
  private show2() { this.rig.syncCargo(this.items.filter((i: Item) => !this.gone.has(i.id))); }
  private sweep() { for (const a of this.away) { a.m.removeFromParent(); a.m.geometry.dispose(); } this.away = []; this.gone.clear(); }
  private stepQuirk(dt: number) {
    for (const a of [...this.away]) { a.t += dt; a.m.position.addScaledVector(a.v, dt); if (a.fly) { a.v.y += dt * 0.6; a.m.rotation.y += dt; } else { a.v.y -= dt * 9.8; if (a.m.position.y < 0.02) { a.m.position.y = 0.02; a.v.y = Math.abs(a.v.y) * 0.35; a.v.x *= 0.995; a.v.z *= 0.995; } a.m.rotation.x += dt * 5; } if (a.t > (a.fly ? 7 : 4)) { a.m.removeFromParent(); a.m.geometry.dispose(); this.away.splice(this.away.indexOf(a), 1); } }
    this.quirkT = Math.max(0, this.quirkT - dt); const q = this.quirk, horn = this.input.horn, hit = horn && !this.honked; this.honked = horn; if (!q || this.state !== 'drive' || this.paused) return; const v = Math.abs(this.body.v), strap = this.hara.firm.includes('straps') ? SOFT : 1;
    if (q === 'horn' && hit) { this.items.forEach((i, n) => { i.health = Math.max(0, i.health - 0.1 - (n % 2) * 0.05); }); this.ui.flash('cargo'); this.react(() => this.sound.flutter()); this.flee(); }
    if (q === 'wind' && v > GUST) { this.items.forEach((i, n) => { i.health = Math.max(0, i.health - dt * 0.05 * strap * (v - GUST) * (1 + (n % 3) * 0.35)); }); this.ui.flash('cargo'); this.react(() => this.sound.creak(0.7)); this.flee(); }
    if (q === 'restless' && (this.restT -= dt) <= 0) { this.restT = 7 + Math.random() * 5; const i = this.items[Math.floor(Math.random() * this.items.length)]!, was = [i.x, i.y, i.rot] as const; i.placed = false; const free: [number, number][] = []; for (let x = 0; x < GRID.w; x++) for (let y = 0; y < GRID.l; y++) if ((x !== was[0] || Math.abs(y - was[1]) > 1) && dropLayer(this.items, i, x, y, false) === 0) free.push([x, y]); const to = free[Math.floor(Math.random() * free.length)]; if (to) place(this.items, i, ...to); else place(this.items, i, ...was); this.rig.syncCargo(this.items); this.rig.jolt(0.25); this.weigh(); this.react(() => this.sound.baa()); }
  }
  /** يعيد نفس الطلبية من أولها، بلا خسارة. */
  again() { const j = this.job; this.toStreet(); this.take(j); }
  override cue(c: Cue, force = false, who: Speaker = 'abuAbed') {
    const l = LINES[c]; if (!l || (!force && (this.cueT > 0 || (this.last.get(c) ?? -99) > this.seconds - 7))) return; const i = ((this.cues.get(c) ?? Math.floor(Math.random() * l.length)) + 1) % l.length; this.cues.set(c, i); this.last.set(c, this.seconds); this.cueT = 3.6; this.ui.say(who, l[i]!);
  }
  moment(m: Moment, who: Speaker, once = false) { const n = this.lineI.get(m) ?? 0; if (once && n) return; this.lineI.set(m, n + 1); const l = MOMENTS[m]; this.cueT = 3.6; this.ui.say(who, l[n % l.length]!); }

  // ---- الوصول: يفرّغ، أو يبني
  protected override startServe() {
    this.body.v = 0; this.hold = 0; this.world.setZone(null); if (this.cockpitView) { this.cockpitView = false; this.rig.cockpit(false); } this.camInit = false;
    const tip = this.job === 'rubble', gift = this.job === 'odd', bill = settle(this.hara, this.job, this.items, this.trust); this.store(); this.bill = bill; this.scene2 = { kind: tip ? 'tip' : gift ? 'gift' : 'build', t: 0, dur: tip ? 3.4 : gift ? 4.2 : this.still.matches ? 2.5 : SHOW, n: this.items.length, bill }; this.sound.stamp();
    if (!tip) { if (!gift) this.street.refresh(this.hara, this.job); for (const i of this.items) i.placed = false; this.rig.syncCargo(this.items); } this.set('reveal'); if (tip) this.moment('tip', 'abuAbed');
  }
  skip() { if (this.scene2) this.scene2.t = this.scene2.dur; }
  get reveal() { return this.scene2 ? clamp(this.scene2.t / this.scene2.dur, 0, 1) : 1; }
  private stepReveal(dt: number) {
    const s = this.scene2; if (!s) return; s.t += dt; const k = clamp(s.t / s.dur, 0, 1); this.pickT -= dt;
    if (s.kind === 'gift') this.street.offer(true, k);
    else if (s.kind === 'tip') { const keep = Math.ceil(s.n * (1 - clamp(k * 1.25, 0, 1))), on = this.items.filter((i) => i.placed).sort((a, b) => b.z - a.z || b.y - a.y); if (on.length > keep) { on[0]!.placed = false; this.rig.syncCargo(this.items); this.sound.put(true); this.sound.rattle(0.5, 3); const h = hitchPoint(this.body, this.V), p = local(h[0], h[1], this.body.th, -5.4, 0); for (let i = 0; i < 4; i++) this.puff(p[0], p[1], 1); } }
    else { this.street.grow(this.job as 'house' | 'plot', k); if (this.pickT <= 0 && k < 0.96) { this.pickT = 0.34; this.sound.put(Math.random() < 0.5); const c = this.street.at(this.lot, (Math.random() - 0.5) * 11, 0, (Math.random() - 0.5) * 7); for (let i = 0; i < 3; i++) this.puff(c.x, c.z, 1.1); this.crewAt(); } }
    if (k < 1) return; this.scene2 = null; for (const c of Object.values(this.world.sites[this.lot]!.crew)) c.stride = 0; this.sound.win(); if (s.kind === 'tip') { this.parkAt(this.world.sites[0]!.s - 27); this.street.refresh(this.hara); this.focus = 'rubble'; } else { if (s.kind === 'gift') this.street.refresh(this.hara); this.focus = this.job; }
    this.set('report'); this.ui.paid(this); if (s.kind === 'tip') this.moment(this.st.done.rubble ? 'cleared' : 'more', 'abuAbed'); else { const T = TEXT[this.hara.cur], sad = this.job === 'odd' && s.bill!.share < 0.6; this.cueT = 4; this.ui.say('abuAbed', sad ? T.odd.sad : T[this.job as 'house' | 'plot' | 'odd'].end); }
  }
  /** الفريق يتنقّل بين أطراف الورشة أثناء البناء. */
  private crewAt() { const i = this.lot; for (const [j, p] of Object.values(this.world.sites[i]!.crew).entries()) { const v = this.street.at(i, -5 + j * 4.6 + Math.sin(this.world.t * 1.3 + j * 2) * 2.2, 0, 7.6 + Math.cos(this.world.t + j) * 0.8), dx = v.x - p.x, dz = v.z - p.z; if (Math.hypot(dx, dz) > 0.05) p.h = Math.atan2(dx, dz); p.x += dx * 0.45; p.z += dz * 0.45; p.stride = 0.7; p.pose = j === 1 ? 1 : 0; } }
  protected override finish() { /* لا تقرير نجوم هنا */ }

  override step() { super.step(); const dt = 1 / 60; this.stepQuirk(dt); if (this.state === 'dig') this.stepDig(dt); if (this.state === 'reveal') this.stepReveal(dt); this.street?.update(dt); if (this.state === 'street' || this.state === 'dig' || this.state === 'reveal' || this.state === 'report') this.cueT = Math.max(0, this.cueT - dt); }
  override togglePause() { if (this.state === 'dig' && !this.paused) { this.paused = true; this.ui.pause(true); return; } if (this.paused && this.state !== 'drive') { this.paused = false; this.ui.pause(false); return; } super.togglePause(); }

  protected override updateCamera(b: Body, dt: number) {
    const port = innerWidth < innerHeight, at = (x: number, y: number, z: number) => this.rig.trailer.localToWorld(new THREE.Vector3(x, y, z));
    if (this.state === 'dig') {
      this.rig.group.updateMatrixWorld(true); const s = this.swing, c = cellPos(1, 0, 0), z = c[2] - (s.row * (c[2] - cellPos(1, GRID.l - 1, 0)[2])) / (GRID.l - 1), mid = (c[2] + cellPos(1, GRID.l - 1, 0)[2]) / 2, k = s.drop, dig = Math.sin(clamp(k, 0, 1) * Math.PI), y = LIFT - Math.max(0, Math.sin(clamp((k - 0.62) / 0.38, 0, 1) * Math.PI)) * 0.55;
      const over = at(0, y, z), heap = at(-7.2, 0.9, mid - 1.5), t = k > 0 && k < 0.66 ? over.lerp(heap, Math.sin(clamp(k / 0.66, 0, 1) * Math.PI)) : over; this.street.reach(true, at(-3.9, 0, mid), t, k <= 0 || dig < 0.5 || k < 0.35);
      this.aim(port ? at(4.6, 5.4, mid - 6.6) : at(4.4, 4.1, mid - 5.6), at(-0.9, 0.95, mid + 0.2), 5, dt); return;
    }
    if (this.state === 'reveal' && this.scene2?.kind === 'build') { const k = this.reveal, [e, t] = this.street.eye(this.job, port), i = this.lot, a = this.street.at(i, -9 + k * 15.5, 3.2 + k * 1.8, 21.5 + k * (port ? 7 : 1.5)); this.aim(k > 0.98 ? e : a, t, 3, dt); return; }
    if (this.state === 'reveal' && this.scene2?.kind === 'gift') { const [e, t] = this.street.eye('odd', port); this.aim(e, t, 4, dt); return; }
    if (this.state === 'reveal') { this.rig.group.updateMatrixWorld(true); this.aim(at(port ? 4 : 5.2, 3.4, -9.6), at(-0.6, 0.7, -3.4), 5, dt); return; }
    if (this.state === 'street' || this.state === 'report') { const [e, t] = this.street.eye(this.state === 'report' && this.job === 'odd' ? 'kept' : this.focus, port); this.menuT += this.still.matches ? 0 : dt; e.y += Math.sin(this.menuT * 0.3) * 0.15; const d = Math.sin(this.menuT * 0.17) * 0.5; e.x += d; e.z += d; this.aim(e, t, 2.6, dt); this.trauma = damp(this.trauma, 0, 4, dt); return; }
    super.updateCamera(b, dt);
  }
  /** الفاتورة في الجوال تحت، فيرتفع المشهد فوقها. */
  override resize() { super.resize(); const w = innerWidth, h = innerHeight; if (this.state === 'report' && w < h) { this.camera.setViewOffset(w, h, 0, h * 0.22, w, h); this.camera.updateProjectionMatrix(); } }
  /** مع وجود لوحة مفتوحة تثبت الفقاعة بعيدًا عنها. */
  override headOf(who: Speaker) { return this.state === 'dig' || this.state === 'report' || this.state === 'street' ? null : super.headOf(who); }
  /** صورة ثابتة المقاس من نقطة النظر نفسها، لتقارن قبل وبعد. */
  shot(w = 960, h = 540, q = 0.82): string {
    const r = this.renderer, cam = new THREE.PerspectiveCamera(54, w / h, 0.12, 620), [e, t] = this.street.eye('all', false), c = document.createElement('canvas'), ab = this.abu.visible, rig = this.rig.group.visible, chev = this.chev.visible; cam.position.copy(e); cam.lookAt(t); cam.updateMatrixWorld(true);
    this.abu.visible = false; this.rig.group.visible = false; this.chev.visible = false; this.street.update(0); this.world.update(0, e.x, e.z, () => {}, null); this.world.props.update(e.x, e.z, this.tier.range); const ratio = r.getPixelRatio();
    r.setPixelRatio(1); r.setSize(w, h, false); r.render(this.scene, cam); c.width = w; c.height = h; c.getContext('2d')!.drawImage(r.domElement, 0, 0, w, h); this.abu.visible = ab; this.rig.group.visible = rig; this.chev.visible = chev; r.setPixelRatio(ratio); this.frames = 0; this.resize(); return c.toDataURL('image/jpeg', q);
  }
}
