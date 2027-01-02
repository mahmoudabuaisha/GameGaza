import * as THREE from 'three';
import type { Sound } from '../core/audio';
import { clamp, damp } from '../core/math';
import type { Save } from '../core/save';
import type { Cue, Speaker } from '../data/dialogue';
import { GRID, makeItems } from '../gameplay/cargo';
import { Game, type LoadLevel } from '../gameplay/game';
import { cellPos } from '../vehicles/models';
import { hitchPoint, local, newBody, type Body } from '../vehicles/physics';
import { allDone, buy, fresh, JOBS, open, repair, scoopInto, settle, store, type Bill, type Hara, type JobId, type TouchId } from './rules';
import { Street } from './street';
import { LINES, MOMENTS, type Moment } from './text';
import type { HaraUI } from './ui';

/** أقصى ارتفاع للدلو فوق المقطورة قبل الرمي. */
const LIFT = 2.5, SHOW = 7.5;
type Scene = { kind: 'build' | 'tip'; t: number; dur: number; n: number; bill: Bill | null };

/** «نعمّرها»: نفس القيادة والعالم، وفوقهما جرّافة وإعمار بدل التوزيع. */
export class Haul extends Game {
  declare protected ui: HaraUI;
  job: JobId = 'rubble'; street!: Street; bill: Bill | null = null; focus: JobId | 'all' = 'all';
  /** الجرّافة: موقع الدلو على طول المقطورة 0..4، ومرحلة الحركة */ swing = { row: 0, t: 0, drop: 0 };
  private scene2: Scene | null = null; private pickT = 0; private lineI = new Map<string, number>();
  constructor(canvas: HTMLCanvasElement, fetchLevel: LoadLevel, save: Save, readonly hara: Hara, ui: HaraUI, sound: Sound) { super(canvas, fetchLevel, save, ui, sound); }
  /** تقدّم اللعبة الأخرى لا يُمسّ: هذه التجربة تحفظ في مفتاحها وحده. */
  protected override store() { store(this.hara); }
  protected override teach() { /* لا درس هنا: أول مشوار قصير، والتلميحات على الشاشة */ }

  async start(msg?: (p: number, t?: string) => void) {
    await this.open('hara' as Parameters<Game['open']>[0], msg); this.street?.dispose();
    this.street = new Street(this.world, this.hara.evening, this.tier.shadow > 0); this.scene.add(this.street.group); this.street.refresh(this.hara); this.toStreet(); if (!this.hara.before) { this.hara.before = this.shot(); this.store(); }
  }
  private get truckId() { return this.hara.touches.includes('truck') ? 'truck' as const : 'pickup' as const; }
  override refreshRig() { this.equip(this.truckId, 'open', true); }
  /** يوقف المركبة على مسافة من المسار. */
  private parkAt(s: number) { const p = this.world.lane(s); this.body = newBody(p.x, p.z, p.h); this.prev = { ...this.body }; this.pathS = s; this.camInit = false; this.traffic.reset(s); }

  // ---- الشارع: لوحة الطلبيات
  toStreet() {
    this.paused = false; this.sound.suspend(false); this.level.cargo = {}; this.equip(this.truckId, 'open'); this.resetRun(); this.street.reach(false); this.parkAt(this.world.sites[0]!.s - 27);
    this.focus = allDone(this.hara) ? 'all' : this.hara.done.rubble ? (open(this.hara, 'bakery') ? 'bakery' : 'play') : 'rubble'; this.set('street');
  }
  gaze(j: JobId | 'all') { if (this.focus !== j) { this.focus = j; this.sound.tap(); } }
  take(j: JobId) {
    if (!open(this.hara, j)) return; this.job = j; this.bill = null; this.level.cargo = JOBS[j].cargo; this.equip(this.truckId, 'open'); this.resetRun(); this.last.clear();
    if (j === 'rubble') {
      this.items = makeItems({ rubble: this.hara.left }); this.rig.syncCargo(this.items); this.parkAt(this.world.sites[0]!.s); this.swing = { row: 0, t: 0, drop: 0 }; this.weigh(); this.set('dig'); this.moment('dig', 'abuAbed');
    } else { this.toLoading(); this.moment('load', 'umKhalil'); }
  }
  buyTouch(t: TouchId) { if (!buy(this.hara, t)) return; this.store(); this.sound.stamp(); this.sound.good(); if (t === 'truck') this.equip('truck', 'open'); this.street.refresh(this.hara); this.focus = t === 'mural' ? 'play' : t === 'tea' ? 'bakery' : 'all'; this.ui.show('street', this); }
  fixAll() { if (!repair(this.hara)) return; this.store(); this.sound.good(); this.street.refresh(this.hara); this.ui.show('street', this); }
  paint(i: number) { this.hara.awning = i; this.store(); this.sound.tap(); if (this.hara.done.bakery) { this.street.refresh(this.hara); this.focus = 'bakery'; } this.ui.show('street', this); }
  /** السهرة أو النهار: يُعاد فتح الشارع بإضاءة أخرى. */
  async evening(on: boolean) { if (this.busy || !allDone(this.hara)) return; this.busy = true; this.ui.wait(true); try { this.hara.evening = on; if (on) this.hara.party = true; this.store(); await this.start(); this.focus = 'all'; if (on) { this.sound.win(); this.moment('party', 'abuAbed'); } } catch (e) { console.warn(e); this.ui.fatal('load'); } finally { this.busy = false; this.ui.wait(false); } }
  async restart() { if (this.busy) return; this.busy = true; this.ui.wait(true); try { const before = this.hara.before; Object.assign(this.hara, fresh(), { before }); this.store(); await this.start(); } catch (e) { console.warn(e); this.ui.fatal('load'); } finally { this.busy = false; this.ui.wait(false); } }

  // ---- الجرّافة
  override get weight() { return this.state === 'dig' ? Math.round(this.load.mass) : super.weight; }
  get scooped() { return this.items.filter((i) => i.placed).length; }
  /** الدلو فوق الصف الأقرب الآن. */
  get row() { return clamp(Math.round(this.swing.row), 0, GRID.l - 1); }
  drop() {
    const s = this.swing; if (this.state !== 'dig' || s.drop > 0 || this.scooped >= this.items.length) return; const it = scoopInto(this.items, this.row); if (!it) return;
    s.drop = 1; this.sound.put(true); this.sound.rattle(0.7, 4); this.rig.jolt(0.25); this.feel(0.16); this.rig.syncCargo(this.items); this.street.heap(this.hara.left - this.scooped); this.weigh();
    const c = this.rig.trailer.localToWorld(new THREE.Vector3(...cellPos(it.x, it.y, it.z))); for (let i = 0; i < 5; i++) this.puff(c.x, c.z, 0.6); this.ui.dig(this); if (this.weight > this.V.cap) this.moment('digFull', 'abuAbed', true);
  }
  private stepDig(dt: number) { const s = this.swing; if (s.drop > 0) { s.drop = Math.max(0, s.drop - dt * 1.25); return; } s.t += dt * (this.still.matches ? 0.28 : 0.46); const k = s.t % 2; s.row = (k < 1 ? k : 2 - k) * (GRID.l - 1); }

  // ---- المشوار
  override startDrive() {
    if (this.job === 'rubble') { this.items = this.items.filter((i) => i.placed); if (!this.items.length) return; this.rig.syncCargo(this.items); } else if (!this.allPlaced) return;
    this.street.reach(false); this.selected = null; this.rig.showGhost(null); this.weigh(); this.hara.kg += this.weight; this.leg = JOBS[this.job].leg; this.nextLeg(); this.camInit = false; this.lesson = -1; this.set('drive'); this.cue(this.weight > this.V.cap * 1.05 ? 'heavy' : 'start', true);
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
    const tip = this.job === 'rubble', bill = settle(this.hara, this.job, this.items, this.trust); this.store(); this.bill = bill; this.scene2 = { kind: tip ? 'tip' : 'build', t: 0, dur: tip ? 3.4 : this.still.matches ? 2.5 : SHOW, n: this.items.length, bill }; this.sound.stamp();
    if (!tip) { this.street.refresh(this.hara, this.job); for (const i of this.items) i.placed = false; this.rig.syncCargo(this.items); } this.set('reveal'); if (tip) this.moment('tip', 'abuAbed');
  }
  skip() { if (this.scene2) this.scene2.t = this.scene2.dur; }
  get reveal() { return this.scene2 ? clamp(this.scene2.t / this.scene2.dur, 0, 1) : 1; }
  private stepReveal(dt: number) {
    const s = this.scene2; if (!s) return; s.t += dt; const k = clamp(s.t / s.dur, 0, 1); this.pickT -= dt;
    if (s.kind === 'tip') { const keep = Math.ceil(s.n * (1 - clamp(k * 1.25, 0, 1))), on = this.items.filter((i) => i.placed).sort((a, b) => b.z - a.z || b.y - a.y); if (on.length > keep) { on[0]!.placed = false; this.rig.syncCargo(this.items); this.sound.put(true); this.sound.rattle(0.5, 3); const h = hitchPoint(this.body, this.V), p = local(h[0], h[1], this.body.th, -5.4, 0); for (let i = 0; i < 4; i++) this.puff(p[0], p[1], 1); } }
    else { this.street.grow(this.job as 'bakery' | 'play', k); if (this.pickT <= 0 && k < 0.96) { this.pickT = 0.34; this.sound.put(Math.random() < 0.5); const c = this.street.at(this.job === 'bakery' ? 0 : 1, (Math.random() - 0.5) * 11, 0, (Math.random() - 0.5) * 7); for (let i = 0; i < 3; i++) this.puff(c.x, c.z, 1.1); this.crewAt(); } }
    if (k < 1) return; this.scene2 = null; for (const c of Object.values(this.world.sites[this.job === 'bakery' ? 0 : 1]!.crew)) c.stride = 0; this.sound.win(); if (s.kind === 'tip') { this.parkAt(this.world.sites[0]!.s - 27); this.street.refresh(this.hara); this.focus = 'rubble'; } else this.focus = this.job;
    this.set('report'); this.ui.paid(this); this.moment(s.kind === 'tip' ? (this.hara.done.rubble ? 'cleared' : 'more') : (this.job as 'bakery' | 'play'), 'abuAbed');
  }
  /** الفريق يتنقّل بين أطراف الورشة أثناء البناء. */
  private crewAt() { const i = this.job === 'bakery' ? 0 : 1; for (const [j, p] of Object.values(this.world.sites[i]!.crew).entries()) { const v = this.street.at(i, -5 + j * 4.6 + Math.sin(this.world.t * 1.3 + j * 2) * 2.2, 0, 7.6 + Math.cos(this.world.t + j) * 0.8), dx = v.x - p.x, dz = v.z - p.z; if (Math.hypot(dx, dz) > 0.05) p.h = Math.atan2(dx, dz); p.x += dx * 0.45; p.z += dz * 0.45; p.stride = 0.7; p.pose = j === 1 ? 1 : 0; } }
  protected override finish() { /* لا تقرير نجوم هنا */ }

  override step() { super.step(); const dt = 1 / 60; if (this.state === 'dig') this.stepDig(dt); if (this.state === 'reveal') this.stepReveal(dt); this.street?.update(dt); if (this.state === 'street' || this.state === 'dig' || this.state === 'reveal' || this.state === 'report') this.cueT = Math.max(0, this.cueT - dt); }
  override togglePause() { if (this.state === 'dig' && !this.paused) { this.paused = true; this.ui.pause(true); return; } if (this.paused && this.state !== 'drive') { this.paused = false; this.ui.pause(false); return; } super.togglePause(); }

  protected override updateCamera(b: Body, dt: number) {
    const port = innerWidth < innerHeight, at = (x: number, y: number, z: number) => this.rig.trailer.localToWorld(new THREE.Vector3(x, y, z));
    if (this.state === 'dig') {
      this.rig.group.updateMatrixWorld(true); const s = this.swing, c = cellPos(1, 0, 0), z = c[2] - (s.row * (c[2] - cellPos(1, GRID.l - 1, 0)[2])) / (GRID.l - 1), mid = (c[2] + cellPos(1, GRID.l - 1, 0)[2]) / 2, k = s.drop, dig = Math.sin(clamp(k, 0, 1) * Math.PI), y = LIFT - Math.max(0, Math.sin(clamp((k - 0.62) / 0.38, 0, 1) * Math.PI)) * 0.55;
      const over = at(0, y, z), heap = at(-7.2, 0.9, mid - 1.5), t = k > 0 && k < 0.66 ? over.lerp(heap, Math.sin(clamp(k / 0.66, 0, 1) * Math.PI)) : over; this.street.reach(true, at(-3.9, 0, mid), t, k <= 0 || dig < 0.5 || k < 0.35);
      this.aim(port ? at(4.6, 5.4, mid - 6.6) : at(4.4, 4.1, mid - 5.6), at(-0.9, 0.95, mid + 0.2), 5, dt); return;
    }
    if (this.state === 'reveal' && this.scene2?.kind === 'build') { const k = this.reveal, [e, t] = this.street.eye(this.job, port), i = this.job === 'bakery' ? 0 : 1, a = this.street.at(i, -9 + k * 15.5, 3.2 + k * 1.8, 21.5 + k * (port ? 7 : 1.5)); this.aim(k > 0.98 ? e : a, t, 3, dt); return; }
    if (this.state === 'reveal') { this.rig.group.updateMatrixWorld(true); this.aim(at(port ? 4 : 5.2, 3.4, -9.6), at(-0.6, 0.7, -3.4), 5, dt); return; }
    if (this.state === 'street' || this.state === 'report') { const [e, t] = this.street.eye(this.focus, port); this.menuT += this.still.matches ? 0 : dt; e.y += Math.sin(this.menuT * 0.3) * 0.15; const d = Math.sin(this.menuT * 0.17) * 0.5; e.x += d; e.z += d; this.aim(e, t, 2.6, dt); this.trauma = damp(this.trauma, 0, 4, dt); return; }
    super.updateCamera(b, dt);
  }
  /** الفاتورة في الجوال تحت، فيرتفع المشهد فوقها. */
  override resize() { super.resize(); const w = innerWidth, h = innerHeight; if (this.state === 'report' && w < h) { this.camera.setViewOffset(w, h, 0, h * 0.22, w, h); this.camera.updateProjectionMatrix(); } }
  /** مع وجود لوحة مفتوحة تثبت الفقاعة بعيدًا عنها. */
  override headOf(who: Speaker) { return this.state === 'dig' || this.state === 'report' || this.state === 'street' ? null : super.headOf(who); }
  /** صورة ثابتة المقاس من نقطة النظر نفسها، لتقارن قبل وبعد. */
  shot(w = 960, h = 540): string {
    const r = this.renderer, cam = new THREE.PerspectiveCamera(54, w / h, 0.12, 620), [e, t] = this.street.eye('all', false), c = document.createElement('canvas'), ab = this.abu.visible, rig = this.rig.group.visible, chev = this.chev.visible; cam.position.copy(e); cam.lookAt(t); cam.updateMatrixWorld(true);
    this.abu.visible = false; this.rig.group.visible = false; this.chev.visible = false; this.street.update(0); this.world.update(0, e.x, e.z, () => {}, null); this.world.props.update(e.x, e.z, this.tier.range); const ratio = r.getPixelRatio();
    r.setPixelRatio(1); r.setSize(w, h, false); r.render(this.scene, cam); c.width = w; c.height = h; c.getContext('2d')!.drawImage(r.domElement, 0, 0, w, h); this.abu.visible = ab; this.rig.group.visible = rig; this.chev.visible = chev; r.setPixelRatio(ratio); this.frames = 0; this.resize(); return c.toDataURL('image/jpeg', 0.82);
  }
}
