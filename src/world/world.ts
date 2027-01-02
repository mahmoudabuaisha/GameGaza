import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BALANCE, LIGHT, type TimeOfDay } from '../config/balance';
import { mirror } from '../core/post';
import { BRAND } from '../config/brand';
import { clamp, pick, rng } from '../core/math';
import { THEMES, type LineId, type Theme } from '../data/lines';
import type { AidType, ItemKind } from '../data/aid';
import type { TrailerId, VehicleId } from '../data/vehicles';
import type { Tier } from '../core/quality';
import type { Pothole } from '../vehicles/physics';
import { makeBuildings, type Clear } from './buildings';
import { makeCovers, makeKerbs, makeWalls } from './kerbs';
import { makeGround } from './ground';
import { purge } from './build';
import { buildLandmark, type Landmark, type LandmarkType } from './landmarks';
import { lifeSigns, placeStation, smokePlumes, type LifeKind, type Station } from './life';
import { makeMotes, makeRain, makeSea } from './weather';
import { Crowd, type Person } from './people';
import { defineProps, Instancer } from './props';
import { Path, SHOULDER, type MapData, type P, Roads } from './roads';
import { skyTexture } from './photos';
import { facades, label, mud, pothole, puddle, signs, soft, windowsLit } from './textures';
import { itemGeometry } from '../vehicles/models';
import { trafficModel } from '../vehicles/street';

export interface StopData { at: P; families: number; name: string; /** الاسم على لافتة العالم، عربي دائمًا */ sign: string; speaker: string }
export interface LevelData {
  id: string; line: LineId; map: string; timeOfDay: TimeOfDay; aid: AidType; vehicle: VehicleId; trailer: TrailerId; quick: boolean; festive: boolean; families: number; parTime: number; seed: number;
  cargo: Partial<Record<ItemKind, number>>; depot: P; landmark: { type: LandmarkType; at: P; radius: number }; weather: 'clear' | 'rain'; /** الاتصالات تقطع وترجع */ signal?: boolean; /** السولار محسوب */ fuel?: boolean; /** نازحون على الطريق */ moving?: boolean; mud: number; convoy: boolean; closed: P[];
  /** «نعمّرها»: بدل خيمة التوزيع قطعة أرض خالية عند كل محطة، بعمق ونصف قطر بالمتر */ lots?: { d: number; r: number }[];
  stops: StopData[]; potholes: number; puddles: number; traffic: number; crossings: number;
}
/** نقطة على المسار مع اتجاه السير واتجاه اليمين. */
export interface Pose { x: number; z: number; dx: number; dz: number; rx: number; rz: number; h: number; hw: number }
export interface Site { s: number; pose: Pose; center: P; crew: { samar: Person; hamoudeh: Person; layan: Person } }
export interface Crossing { s: number; person: Person; side: number; t: number; state: 'wait' | 'cross' | 'done'; from: P; to: P }

export const FONT = 'Rakkas';

/** بعد هذه المسافة تُرسم كتلة المباني بجدار واحد لكل ضلع: الشباك هناك بضعة بكسلات وسط الغبار. */
const FAR = 125;
export class World {
  group = new THREE.Group();
  roads: Roads;
  path: Path;
  /** طول الرحلة حتى آخر محطة؛ الخط نفسه يمتد بعدها ليكمل السير طريقه. */
  trip: number;
  crowd: Crowd;
  props = new Instancer();
  holes: Pothole[] = [];
  sites: Site[] = [];
  depot!: { pose: Pose; umKhalil: Person; hamoudeh: Person; layan: Person };
  crossings: Crossing[] = [];
  walkers: { p: Person; path: Path; s: number; v: number; /** واقف يتفرّج أو يسلّم */ pause?: number }[] = [];
  sun: THREE.DirectionalLight;
  sky: THREE.Mesh;
  zone: THREE.Group;
  theme: Theme; night: boolean; rain: THREE.LineSegments | null = null; sea: THREE.Mesh | null = null; motes: THREE.Points | null = null; coast: P[] = [];
  /** بقع الطين: تُبطئ ولا تكسر */
  muds: { x: number; z: number; r: number }[] = []; private lamp: THREE.PointLight | null = null; private sway: Landmark['sway'] = [];
  /** محطات الحياة اليومية على خط السير، ليعلّق عليها أبو العبد */ stations: Station[] = []; private smoke: THREE.Points | null = null;
  private kids: { p: Person; a: number; r: number; c: P }[] = [];
  private ball: THREE.Mesh;
  private cloths: THREE.Mesh[] = [];
  t = 0;

  constructor(map: MapData, public level: LevelData, tier: Tier) {
    const L = LIGHT[level.timeOfDay], r = rng(level.seed), th = (this.theme = THEMES[level.line]), wet = level.weather === 'rain'; this.night = !!L.night;
    this.roads = new Roads(map, level.closed);
    const { path, stopS, trip } = this.roads.trip(level.depot, level.stops.map((q) => q.at)); this.path = path; this.trip = trip;

    // ---- الإضاءة والسماء
    const dir = new THREE.Vector3(...L.sun).normalize();
    this.sun = new THREE.DirectionalLight(L.sunColor, L.sun_i);
    this.sun.userData.dir = dir;
    this.sun.castShadow = tier.shadow > 0;
    this.sun.shadow.mapSize.set(tier.shadow || 512, tier.shadow || 512);
    const c = this.sun.shadow.camera, R = tier.shadowRange;
    c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 1; c.far = 220;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.06; this.sun.shadow.radius = 3;
    this.group.add(this.sun, this.sun.target, new THREE.HemisphereLight(L.hemi, L.ground, L.hemi_i));
    this.sky = makeSky(dir, L.skyTop, L.skyLow, L.fog, L.cover, this.night, skyTexture(level.timeOfDay, wet));
    this.group.add(this.sky);
    if (map.coast) { for (let i = 0; i < map.coast.length; i += 2) this.coast.push([map.coast[i]!, map.coast[i + 1]!]); this.sea = makeSea(this.coast, dir, L.skyTop, L.fog, this.night); this.group.add(this.sea); }
    if (wet) { this.rain = makeRain(tier.id === 'low' ? 420 : 1100); this.group.add(this.rain); } else if (tier.detail) { this.motes = makeMotes(L.night ? 0x6f86b8 : L.sunColor, L.night ? 0.16 : 0.42); this.group.add(this.motes); }

    // ---- مواقع خالية من المباني: المخزن والمحطات والمعلم
    const depotPose = this.pose(9), clears: Clear[] = [];
    const center = (p: Pose, d: number): P => [p.x + p.rx * (p.hw + d), p.z + p.rz * (p.hw + d)];
    const dc = center(depotPose, 12); clears.push({ x: dc[0], z: dc[1], r: 12 });
    const stopPoses = stopS.map((s) => this.pose(s - 6));
    stopPoses.forEach((p, i) => { const l = level.lots?.[i] ?? { d: 8.5, r: 9 }, q = center(p, l.d); clears.push({ x: q[0], z: q[1], r: l.r }); });
    const lm: P = [level.landmark.at[0], level.landmark.at[1]];
    clears.push({ x: lm[0], z: lm[1], r: level.landmark.radius });

    this.group.add(makeGround(this.roads, tier.texture, th.sand, wet, tier.detail));
    const built = makeBuildings(map, this.roads, clears, level.seed, facades(tier.texture * 2), signs(FONT), tier.detail, th, (x, z) => this.path.project(x, z).d, this.night ? windowsLit(tier.texture) : null, (x, z) => this.shore(x, z) > 12, dir);
    this.blocks = built.group;
    this.group.add(built.group);

    // ---- الأدوات والنباتات
    const I = this.props, { m: matte } = defineProps(I), pane = new THREE.MeshStandardMaterial({ color: 0x27343a, roughness: 0.15, metalness: 0.3 });
    for (const kind of ['sedan', 'van'] as const) { const m = trafficModel(kind); I.define(`p_${kind}`, m.body, matte, 95, trafficModel(kind, true, false, true).body); I.define(`g_${kind}`, m.glass, pane, 95); }
    for (const b of built.roofs) {
      if (r() < 0.75) for (let i = 0; i < 1 + Math.floor(r() * 3); i++) I.put('tank', b.x + (i - 1) * 1.25, b.y, b.z + (r() - 0.5), r() * 6, 1, pick(r, [0x23211f, 0x2b5f93, 0xd9d6cc, 0x23211f]));
      if (r() < (this.night ? 0.6 : 0.35) && b.r > 4.5) I.put('solar', b.x + 1, b.y, b.z + 2.6, 0);
      if (r() < 0.4) I.put('dish', b.x - 1.8, b.y, b.z - 1.5, r() * 6);
    }
    for (const b of built.bits) I.put(b.kind, b.x, b.y, b.z, b.h, b.s);
    for (const a of built.awnings) I.put('awning', a.x, a.y, a.z, a.h, [a.w * 0.96, 1, 1], pick(r, [0xb5402f, 0x2f7d5f, 0xd9b04a, 0x3f6f9c, 0xd8d0bd]));
    for (const q of built.rubble) { I.put('rubble', q.x, 0, q.z, r() * 6, q.s); I.put('skirt', q.x, 0.05, q.z, r() * 6, q.s * 9.5); }
    stopPoses.forEach((p, i) => { const l = level.lots?.[i]; if (l && i < 2) { const q = center(p, l.d - 21); clears.push({ x: q[0], z: q[1], r: 8 }); } }); // مكان الكاميرا مقابل الشارع يبقى فاضي
    const busy = (x: number, z: number, m = 0) => clears.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + m);
    const boxes = built.polys.map((q) => { const xs = q.map((p) => p[0]), zs = q.map((p) => p[1]); return [Math.min(...xs, xs[0]! - 4), Math.max(...xs, xs[0]! + 4), Math.min(...zs, zs[0]! - 4), Math.max(...zs, zs[0]! + 4)] as const; });
    // فهرس خلايا: كل نقطة تفحص المباني القريبة منها وحدها
    const cells = new Map<number, number[]>(), none: number[] = [], ck = (i: number, j: number) => i * 65536 + j; boxes.forEach((b, n) => { for (let i = Math.floor(b[0] / 32); i <= Math.floor(b[1] / 32); i++) for (let j = Math.floor(b[2] / 32); j <= Math.floor(b[3] / 32); j++) { const k = ck(i, j), c = cells.get(k); if (c) c.push(n); else cells.set(k, [n]); } });
    const inside = (x: number, z: number) => (cells.get(ck(Math.floor(x / 32), Math.floor(z / 32))) ?? none).some((n) => { const q = built.polys[n]!, bx = boxes[n]!; if (x < bx[0] || x > bx[1] || z < bx[2] || z > bx[3]) return false; let c2 = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const a = q[i]!, b = q[j]!; if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c2 = !c2; } return c2 || Math.hypot(q[0]![0] - x, q[0]![1] - z) < 4; });
    this.life(r, busy, inside, clears);
    { const kerbs = makeKerbs(this.roads, level.seed, 0.25 + th.ruin * 1.6, wet), covers = makeCovers(this.roads, level.seed); for (const m of [kerbs, covers]) if (m) this.group.add(m); }
    const yard = makeWalls(this.roads, level.seed, th.walls, busy, inside, tier.shadow > 0), walled = new Set(yard.lines.map((q) => `${Math.round(q.x / 3)},${Math.round(q.z / 3)}`)), onWall = (x: number, z: number) => { for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (walled.has(`${Math.round(x / 3) + a},${Math.round(z / 3) + b}`)) return true; return false; }; if (yard.mesh) this.group.add(yard.mesh);
    const wires: number[] = [];
    this.roads.edges.forEach((e, ei) => {
      const p = new Path(e.pts); let last: P | null = null;
      const a = this.roads.degree(e.a) > 1 ? 13 : 4, b = p.length - (this.roads.degree(e.b) > 1 ? 13 : 4);
      const spot = (s: number, off: number): P | null => { const q = p.at(s), P0: P = [q.x - q.dz * off, q.z + q.dx * off]; const n = this.roads.nearest(P0[0], P0[1]); return n && n.d < SHOULDER + 0.35 ? null : P0; };
      for (let s = a; s < b; s += 31) {
        const q = spot(s, e.hw + 2.0); if (!q) { last = null; continue; }
        const d = p.at(s), h = Math.atan2(d.dx, d.dz);
        if (this.night) { const lx = q[0] + d.dz * 1.5, lz = q[1] - d.dx * 1.5; I.put('lamp', q[0] + d.dx * 1.2, 0, q[1] + d.dz * 1.2, h); I.put('bulb', lx + d.dx * 1.2, 4.72, lz + d.dz * 1.2); I.put('pool', lx + d.dz * 1.4, 0.06, lz - d.dx * 1.4, 0, 1); }
        if (!th.poles) continue;
        I.put('pole', q[0], 0, q[1], h);
        if (last) for (const o of [-0.75, 0, 0.75]) for (let k = 0; k < 8; k++) for (const t of [k / 8, (k + 1) / 8]) wires.push(last[0] + (q[0] - last[0]) * t - d.dz * o, 7.2 - Math.sin(t * Math.PI) * 0.75, last[1] + (q[1] - last[1]) * t + d.dx * o);
        last = q;
      }
      for (let s = a + 5; s < b; s += 5.5 + r() * 5) for (const side of [1, -1]) {
        const q0 = p.at(s), k = r(), q = spot(s + 0.01, side * (e.hw + 2.15)); if (!q || busy(q[0], q[1], -1)) continue;
        const face = Math.atan2(q0.dz * side, -q0.dx * side), along = Math.atan2(q0.dx, q0.dz);
        let c = th.trees; const under = (w: number) => k < (c += w);
        if (k < c && e.cls < 2) { const palm = th.palms > 0.5, n = palm ? 'palm' : 'tree', v = 0.9 + r() * 0.3; I.put(`${n}Trunk`, q[0], 0, q[1], r() * 6, v); I.put(`${n}Leaf`, q[0], 0, q[1], r() * 6, v); }
        else if (under(th.stalls) && (e.cls < 2 || th.stalls > 0.15)) { I.put('stall', q[0], 0, q[1], face, 0.95); I.put('umbrella', q[0], 0, q[1], face, 0.95, pick(r, [0xc23a28, 0x2f7d5f, 0xe0b04a, 0xe9e2d2, 0x2f6fa3])); this.stander(r, q[0] + q0.dx * 1.4, q[1] + q0.dz * 1.4, face); }
        else if (under(th.parked)) { const kind = r() < 0.75 ? 'sedan' : 'van', o = spot(s + 0.01, side * (e.hw + 1.9)); if (o) { const col = pick(r, [0xe5e1d6, 0xb0aca2, 0xd9b233, 0x7f2f28, 0x35506b, 0x8d8a83]); I.put(`p_${kind}`, o[0], 0, o[1], along + (side > 0 ? 0 : Math.PI), 1, col); I.put(`g_${kind}`, o[0], 0, o[1], along + (side > 0 ? 0 : Math.PI)); s += 2; } }
        else if (under(0.06)) for (let i = 0; i < 2 + r() * 3; i++) I.put('crate', q[0] + (r() - 0.5) * 1.3, i > 2 ? 0.38 : 0, q[1] + (r() - 0.5) * 1.3, r() * 6);
        else if (under(th.heaps)) I.put('rubble', q[0], -0.12, q[1], r() * 6, 0.27);
        else if (under(0.03)) I.put('barrel', q[0], 0, q[1], r() * 6, 1, pick(r, [0x2f6fa3, 0x8a4a2c, 0x55524c]));
        else if (under(0.14) && ei % 2 === 0) this.stander(r, q[0], q[1], face + (r() - 0.5) * 2);
      }
    });
    // الأراضي الخالية: خيام ونخيل وأشجار وركام، حتى لا يبقى فراغ أجرد
    const bx = this.roads.nodes.map((n) => n[0]), bz = this.roads.nodes.map((n) => n[1]);
    for (let x = Math.min(...bx); x < Math.max(...bx); x += 9) for (let z = Math.min(...bz); z < Math.max(...bz); z += 9) {
      const X = x + r() * 5, Z = z + r() * 5, d = this.roads.nearest(X, Z, true)!, k = r();
      if (d.d < 5.5 || d.d > 78 || onWall(X, Z) || (k > 0.62 && th.tents < 0.7) || (this.coast.length > 0 && this.shore(X, Z) < 9) || busy(X, Z, 1) || inside(X, Z) || inside(X + 3, Z) || inside(X - 3, Z) || inside(X, Z + 3) || inside(X, Z - 3)) continue;
      const cell = Math.sin(Math.floor(X / 34) * 12.9 + Math.floor(Z / 34) * 78.2) * 0.5 + 0.5, h = Math.atan2(d.dx, d.dz);
      const farm = th.fields && Math.sin(Math.floor(X / 40) * 7.7 + Math.floor(Z / 40) * 31.3) * 0.5 + 0.5 < th.fields;
      if (farm && cell >= th.tents) { if (d.d > 7) I.put('field', x + 4.5, 0.03, z + 4.5, 0); if (k < 0.06) { I.put('treeTrunk', X, 0, Z, 0, 0.8); I.put('treeLeaf', X, 0, Z, 0, 0.8); } }
      else if (cell < th.tents) { I.put(pick(r, ['tent', 'shelterA', 'shelterB', 'shelterA', 'tent']), X, 0, Z, h + pick(r, [0, 1.57, 3.14, 4.71]) + (r() - 0.5) * 0.25, 0.92 + r() * 0.2, pick(r, [0xffffff, 0xf2ead8, 0xdfe6e8, 0xffffff, 0xe6d9bd])); if (r() < 0.3) I.put('barrel', X + 2.4, 0, Z + 1, 0, 1, 0x2f6fa3); if (r() < 0.25) this.stander(r, X + 2.6, Z - 1.4, r() * 6); }
      else if (k < th.palms) { const v = 0.8 + r() * 0.4; I.put('palmTrunk', X, 0, Z, r() * 6, v); I.put('palmLeaf', X, 0, Z, r() * 6, v); }
      else if (k < Math.max(0.42, th.palms + 0.05)) { const s = 0.7 + r() * 0.5; I.put('treeTrunk', X, 0, Z, 0, s); I.put('treeLeaf', X, 0, Z, 0, s); }
      else if (k < 0.5) I.put('rubble', X, -0.1, Z, r() * 6, 0.4 + r() * 0.5);
    }
    if (wires.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x3a342d, transparent: true, opacity: 0.7 })); l.frustumCulled = false; this.group.add(l); }
    // نهاية الشوارع المقصوصة: حاجز وساتر رمل
    this.roads.nodes.forEach((n, i) => {
      if (this.roads.degree(i) !== 1) return;
      const e = this.roads.edges.find((q) => q.a === i || q.b === i)!, o = e.a === i ? e.pts[1]! : e.pts[e.pts.length - 2]!;
      const l = Math.hypot(o[0] - n[0], o[1] - n[1]) || 1, d: P = [(o[0] - n[0]) / l, (o[1] - n[1]) / l], h = Math.atan2(-d[1], d[0]);
      for (let u = -e.hw - 1; u <= e.hw + 1; u += 2.05) I.put('block', n[0] - d[1] * u - d[0] * (e.hw + 0.6), 0, n[1] + d[0] * u - d[1] * (e.hw + 0.6), h);
      const X = n[0] - d[0] * (e.hw + 6), Z = n[1] - d[1] * (e.hw + 6); if (!busy(X, Z, 6)) I.put('rubble', X, -0.1, Z, h, 1.5);
    });

    // شارع مغلق: ركام وحواجز ولوحة، والأسهم تدلّ على البديل
    for (const b of this.roads.barriers) {
      const at = (u: number, v: number): P => [b.x + b.dx * u + b.dz * v, b.z + b.dz * u - b.dx * v], h = Math.atan2(b.dz, -b.dx);
      for (let v = -b.hw - 0.6; v <= b.hw + 0.7; v += 2.05) { const q = at(0, v); I.put('block', q[0], 0, q[1], h + Math.PI / 2 + (r() - 0.5) * 0.2); }
    }
    for (const e of this.roads.edges) if (e.closed) { const p = new Path(e.pts), mid = p.length / 2, long = e.len > 46; for (const s of long ? [mid - 3.5, mid + 3.5] : [mid]) { const q = p.at(clamp(s, 4, p.length - 4)); I.put('rubble', q.x, -0.1, q.z, r() * 6, Math.min(long ? 1.3 : 0.75, e.hw / 4)); } }
    for (const b of this.roads.barriers) for (const f of [1, -1]) { // لوحة مقروءة من كل جهة، قدّام الحاجز
      const s = this.board(3.6, 1, [{ text: 'الطريق مسكّر، لفّ من هون', size: 118, color: '#12262a' }], '#ffd76a', '#12262a'), x = b.x + b.dx * 1.15 * f, z = b.z + b.dz * 1.15 * f; s.position.set(x, 2.35, z); s.rotation.y = Math.atan2(b.dx * f, b.dz * f); (s.material as THREE.MeshStandardMaterial).side = THREE.FrontSide; this.group.add(s);
      for (const v of [-1.5, 1.5]) { const px = x + b.dz * v - b.dx * 0.06 * f, pz = z - b.dx * v - b.dz * 0.06 * f; I.put('lampPost', px, 0, pz); if (f > 0) I.put('barrel', b.x + b.dz * v * 1.9, 0, b.z - b.dx * v * 1.9, 0, 1.1, 0xb8264f); }
    }

    // ---- الناس
    const vest = label([{ text: BRAND.sign, size: 92 }, { text: BRAND.orgEn, size: 40 }], 384, 170, BRAND.colorCss, FONT);
    const box = itemGeometry('basket');
    this.crowd = new Crowd(BRAND.color, vest, box, tier.people, tier.shadow > 0);
    this.crowd.people.push(...this.pending);
    this.group.add(this.crowd.group);
    if (level.landmark.type === 'garden') this.makeGarden(lm, level.landmark.radius, r); else this.makeLandmark(level.landmark.type, lm, level.landmark.radius, r);

    // ---- المخزن (موقع خيالي)
    this.depot = this.makeDepot(depotPose, dc, r);
    // ---- نقاط التوزيع (خيالية)
    stopPoses.forEach((p, i) => this.sites.push(this.makeSite(p, stopS[i]! - 6, center(p, level.lots?.[i]?.d ?? 6.6), level.stops[i]!.sign, r)));

    // لا أحد يقف داخل كومة ركام: يُزاح إلى حافتها، ومن بقي محصورًا بين كومتين لا يظهر
    this.heaps = I.spots('rubble').map((q) => ({ x: q.x, z: q.z, r: q.s * 4.1 + 0.35 }));
    for (const k of this.heaps) for (let i = Math.floor((k.x - k.r) / 16); i <= Math.floor((k.x + k.r) / 16); i++) for (let j = Math.floor((k.z - k.r) / 16); j <= Math.floor((k.z + k.r) / 16); j++) { const c = `${i},${j}`; this.heapGrid.set(c, [...(this.heapGrid.get(c) ?? []), k]); }
    this.crowd.people = this.crowd.people.filter((p) => this.around(p));

    // ---- الحفر
    const near = (s: number) => stopS.some((q) => Math.abs(q - 6 - s) < 18);
    const strew = (n: number, wet: boolean, tex: THREE.Texture) => {
      const spacing = (this.trip - 40) / Math.max(1, n), hg: number[] = [], hu: number[] = [];
      for (let i = 0; i < n; i++) {
        const s = 40 + (i + 0.2 + r() * 0.6) * spacing; if (near(s) || s > this.trip - 6) continue;
        const q = this.pose(s), off = (r() * 1.5 - 0.55) * q.hw * 0.62, rad = wet ? 1.1 + r() * 0.7 : 0.55 + r() * 0.45;
        const x = q.x + q.rx * off, z = q.z + q.rz * off;
        if (wet && this.holes.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + rad + 0.4)) continue;
        this.holes.push({ x, z, r: rad, depth: 0.7 + r() * 0.7, wet });
        const a = r() * 6, k = rad * 1.45, cs = Math.cos(a) * k, sn = Math.sin(a) * k;
        const v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w]) => [x + u! * cs - w! * sn, z + u! * sn + w! * cs]);
        for (const k2 of [0, 2, 1, 0, 3, 2]) { hg.push(v[k2]![0]!, 0.04, v[k2]![1]!); hu.push(k2 === 1 || k2 === 2 ? 1 : 0, k2 > 1 ? 1 : 0); }
      }
      if (!hg.length) return;
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(hg, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(hu, 2)); pg.computeVertexNormals();
      const pm = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: wet ? 0.08 : 1, envMapIntensity: wet ? 2.4 : 1, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -60 })); if (wet) mirror(pm.material, 1);
      pm.receiveShadow = true; pm.renderOrder = -5; pm.frustumCulled = false; this.group.add(pm);
    };
    this.strewMud(level.mud, r, near); strew(level.potholes, false, pothole()); if (level.puddles) strew(level.puddles, true, puddle());

    // ---- مارّة على الأرصفة، وعابرون ينتظرون قبل قطع الشارع
    for (let i = 0; i < tier.walkers; i++) {
      const e = pick(r, this.roads.edges.filter((q) => q.len > 40 && q.cls < 3)), side = r() < 0.5 ? 1 : -1;
      const p = new Path((side > 0 ? e.pts : [...e.pts].reverse()));
      const person = this.crowd.add(r, pick(r, ['man', 'woman', 'elder', 'man', 'woman', 'elderW', 'boy', 'girl'] as const), 0, 0);
      this.walkers.push({ p: person, path: p, s: r() * p.length, v: person.look.startsWith('elder') ? 0.7 : 1.15 + r() * 0.3 }); person.stride = 0.8; if (['boy', 'girl', 'man'].includes(person.look) && r() < 0.5) person.pose = 3;
    }
    for (let i = 0; i < level.crossings; i++) {
      const s = 95 + ((i + 0.4 + r() * 0.3) * (this.trip - 150)) / level.crossings; if (near(s)) continue;
      const q = this.pose(s), o = q.hw + 1.7, clear = (w: number) => !this.heaps.some((k) => Math.hypot(q.x + q.rx * o * w - k.x, q.z + q.rz * o * w - k.z) < k.r), side = i % 2 ? 1 : -1; if (!clear(1) || !clear(-1)) continue;
      const from: P = [q.x + q.rx * o * side, q.z + q.rz * o * side], to: P = [q.x - q.rx * o * side, q.z - q.rz * o * side];
      const person = this.crowd.add(r, pick(r, ['man', 'woman', 'elder', 'elderW'] as const), from[0], from[1], Math.atan2(to[0] - from[0], to[1] - from[1]));
      this.crossings.push({ s, person, side, t: 0, state: 'wait', from, to });
    }
    I.finish(tier.shadow > 0);
    this.group.add(I.group);

    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf0ede4, roughness: 0.6 })); this.ball.castShadow = true; this.group.add(this.ball);
    this.zone = makeZone(); this.group.add(this.zone);
    if (this.night) { this.lamp = new THREE.PointLight(0xffd59a, 90, 26, 1.7); const d = this.depot.pose; this.lamp.position.set(d.x + d.rx * (d.hw + 3), 4.6, d.z + d.rz * (d.hw + 3)); this.group.add(this.lamp); }
  }
  /** يوزّع مشاهد الحياة اليومية على جانبي خط السير، حيث توجد مساحة خالية. */
  private life(r: () => number, busy: (x: number, z: number, m?: number) => boolean, inside: (x: number, z: number) => boolean, clears: Clear[]) {
    const order: LifeKind[] = this.level.moving ? ['move', 'move', 'water', 'move', 'bags', 'move', 'charge'] : this.level.aid === 'school' ? ['school', 'charge', 'school', 'oven', 'school', 'water'] : this.level.weather === 'rain' ? ['bags', 'water', 'move', 'charge', 'bags', 'school'] : ['water', 'charge', 'oven', 'school', 'move', 'water', 'oven', 'bags'];
    const signsAt: { i: number; p: THREE.Vector3; h: number }[] = [], fires: THREE.Vector3[] = []; let k = this.level.seed % order.length;
    for (let s = 46; s < this.trip - 12; s += 9) {
      const kind = order[k % order.length]!, big = kind === 'school' || kind === 'bags'; let done = false;
      for (const side of r() < 0.5 ? [1, -1] : [-1, 1]) for (const d of big ? [7.2, 11] : [4.6, 6.4, 9.5]) {
        if (done) break; const p = this.pose(s), o = (p.hw + d) * side, x = p.x + p.rx * o, z = p.z + p.rz * o, h = Math.atan2(-p.rx * side, -p.rz * side), c = Math.cos(h), n = Math.sin(h), W = big ? 4 : 3.6;
        const pts = [-W, -W / 2, 0, W / 2, W].flatMap((u) => [-1.6, 1.4].map((v): P => [x + u * c + v * n, z - u * n + v * c]));
        if (busy(x, z, 3.5) || pts.some((q) => inside(q[0], q[1]) || this.roads.nearest(q[0], q[1], true)!.d < 1.7) || this.shore(x, z) < 10) continue;
        placeStation(kind, { x, z, h }, { r, put: (a, X, y, Z, H = 0, S = 1, col) => this.props.put(a, X, y, Z, H, S, col), sign: (i, q, H) => signsAt.push({ i, p: q, h: H }), smoke: (q) => fires.push(q),
          person: (look, X, Z, H, pose = 0) => { this.stander(r, X, Z, H, look); this.pending[this.pending.length - 1]!.pose = pose; } });
        clears.push({ x, z, r: big ? 4.4 : 3.9 }); this.stations.push({ kind, s, x, z }); done = true;
      }
      if (done) { k++; s += 34 + r() * 30; }
    }
    const b = lifeSigns(signsAt, FONT); if (b) this.group.add(b); this.smoke = smokePlumes(fires, this.night); if (this.smoke) this.group.add(this.smoke);
  }
  /** بُعد النقطة عن خط الساحل، موجب على اليابسة. */
  shore(x: number, z: number): number {
    if (!this.coast.length) return Infinity; let best = Infinity, side = 1;
    for (let i = 1; i < this.coast.length; i++) { const a = this.coast[i - 1]!, b = this.coast[i]!, dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < best) { best = d; side = dx * (z - a[1]) - dz * (x - a[0]) >= 0 ? 1 : -1; } }
    return best * side;
  }
  /** طراوة الأرض تحت المركبة: 0 إسفلت سليم … 1 رمل عميق. */
  soft(x: number, z: number): number {
    const n = this.roads.nearest(x, z), edge = clamp((n?.d ?? 1) + 1, 0, 1) * 0.6, S = BALANCE.surface[n ? this.roads.edges[n.edge]!.surf : 0]! * (this.rain ? 1.3 : 1);
    return Math.max(edge, S, this.inMud(x, z) ? BALANCE.mud : 0);
  }
  inMud(x: number, z: number) { return this.muds.some((m) => Math.hypot(m.x - x, m.z - z) < m.r * 0.85); }
  private strewMud(n: number, r: () => number, near: (s: number) => boolean) {
    if (!n) return; const pos: number[] = [], uv: number[] = [], gap = (this.trip - 60) / n;
    for (let i = 0; i < n; i++) {
      const s = 50 + (i + 0.2 + r() * 0.6) * gap; if (near(s) || s > this.trip - 8) continue;
      const q = this.pose(s), R = 1.7 + r() * 1.1, o = (r() < 0.62 ? 1 : -1) * q.hw * (0.25 + r() * 0.3), x = q.x + q.rx * o, z = q.z + q.rz * o; this.muds.push({ x, z, r: R });
      const w = R * 1.12, l = R * 1.5, v = [[-w, -l], [w, -l], [w, l], [-w, l]].map(([a, b]) => [x + q.rx * a! + q.dx * b!, z + q.rz * a! + q.dz * b!]); for (const k of [0, 2, 1, 0, 3, 2]) { pos.push(v[k]![0]!, 0.035, v[k]![1]!); uv.push(k === 1 || k === 2 ? 1 : 0, k > 1 ? 1 : 0); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: mud(), color: new THREE.Color(1.7, 1.65, 1.6), side: THREE.DoubleSide, transparent: true, depthWrite: false, roughness: 0.42, envMapIntensity: 0.9, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -55 })); m.receiveShadow = true; m.renderOrder = -5.5; m.frustumCulled = false; this.group.add(m);
  }
  private makeLandmark(type: Exclude<LandmarkType, 'garden'>, c: P, R: number, r: () => number) {
    const n = this.roads.nearest(c[0], c[1], true)!, h = Math.atan2(n.x - c[0], n.z - c[1]), cs = Math.cos(h), sn = Math.sin(h), at = (x: number, z: number): P => [c[0] + x * cs + z * sn, c[1] - x * sn + z * cs];
    const L = buildLandmark(type, R, (name, x, z, a = 0, s = 1, col, y = 0) => { const q = at(x, z); if (this.roads.nearest(q[0], q[1], true)!.d > 2.4) this.props.put(name, q[0], y, q[1], a + h, s, col); }, this.night);
    L.group.position.set(c[0], 0, c[1]); L.group.rotation.y = h; this.group.add(L.group); this.sway = L.sway;
    // الأولاد يلعبون خلف المعلم، بعيدًا عن الطريق
    const k = at(-R * 0.45, -R * 0.25); if (this.shore(k[0], k[1]) > 8) for (let i = 0; i < 4; i++) this.kids.push({ p: this.crowd.add(r, i % 2 ? 'girl' : 'boy', k[0], k[1]), a: r() * 6.28, r: 1.6 + r() * 2, c: k });
    for (let i = 0; i < 6; i++) { const q = at((r() - 0.5) * R * 1.5, R * (0.55 + r() * 0.3)); if (!L.solid.some((o) => { const c = at(o[0], o[1]); return Math.hypot(c[0] - q[0], c[1] - q[1]) < o[2] + 0.7; }) && this.roads.nearest(q[0], q[1], true)!.d > 2.4) this.crowd.add(r, pick(r, ['woman', 'elder', 'man', 'elderW'] as const), q[0], q[1], h + (r() - 0.5) * 4); }
  }
  private pending: Person[] = [];
  heaps: { x: number; z: number; r: number }[] = [];
  private heapGrid = new Map<string, { x: number; z: number; r: number }[]>();
  /** يزيح الشخص إلى حافة أي كومة ركام. false إن بقي محصورًا بين كومتين. */
  private around(p: Person) {
    for (let i = 0; i < 4; i++) {
      const k = this.heapGrid.get(`${Math.floor(p.x / 16)},${Math.floor(p.z / 16)}`)?.find((q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r); if (!k) return true;
      const a = Math.atan2(p.x - k.x, p.z - k.z); p.x = k.x + Math.sin(a) * (k.r + 0.05); p.z = k.z + Math.cos(a) * (k.r + 0.05);
    }
    return false;
  }
  private stander(r: () => number, x: number, z: number, h: number, who?: Person['look']) {
    const look = who ?? pick(r, ['man', 'woman', 'elder', 'man', 'elderW', 'woman'] as const), robe = !['man', 'boy', 'girl'].includes(look);
    this.pending.push({ look, x, y: 0, z, h, tilt: 0, scale: 0.95 + r() * 0.1, dye: new THREE.Color(look === 'elder' ? 0xcfc8b8 : pick(r, robe ? [0x2f2b3a, 0x5a3b45, 0x35474f, 0x6b5a48] : [0x5f7f95, 0x8a4a3c, 0x6b7f56, 0xb08a4c, 0x394f6d])), phase: r() * 6, stride: 0, pose: 0, visible: true });
  }

  pose(s: number): Pose {
    const q = this.path.at(s), a = this.path.at(s - 3), b = this.path.at(s + 3), l = Math.hypot(a.dx + b.dx, a.dz + b.dz) || 1;
    const dx = l > 0.4 ? (a.dx + b.dx) / l : q.dx, dz = l > 0.4 ? (a.dz + b.dz) / l : q.dz;
    return { x: q.x, z: q.z, dx, dz, rx: -dz, rz: dx, h: Math.atan2(dx, dz), hw: this.roads.nearest(q.x, q.z)!.hw };
  }
  /** خط سير المسرب الأيمن. */
  lane(s: number, side = 1): Pose { const p = this.pose(s), o = Math.min(2.5, p.hw * 0.46) * side; p.x += p.rx * o; p.z += p.rz * o; return p; }

  private board(w: number, h: number, lines: { text: string; size: number; color?: string }[], bg: string, border?: string) {
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: label(lines, 1024, Math.round((1024 * h) / w), bg, FONT, border), roughness: 0.85, side: THREE.DoubleSide }));
  }
  private tarp(w: number, d: number, y: number, color: number) {
    const g = new THREE.PlaneGeometry(w, d, 10, 8); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w, v = p.getZ(i) / d; p.setY(i, y - Math.cos(u * Math.PI) * Math.cos(v * Math.PI) * 0.32 + Math.sin(u * 22) * 0.02); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.75, side: THREE.DoubleSide })); m.castShadow = true; this.cloths.push(m); return m;
  }
  private makeDepot(p: Pose, c: P, r: () => number) {
    const g = new THREE.Group(); g.position.set(c[0], 0, c[1]); g.rotation.y = Math.atan2(-p.rx, -p.rz); // الواجهة نحو الشارع = ‎+z
    const wallT = facades(512), wm = new THREE.MeshStandardMaterial({ map: wallT, color: 0xe8dfcf, roughness: 0.95 });
    const face = (w: number, h: number, tile: number) => { const q = new THREE.PlaneGeometry(w, h), uv = q.attributes.uv!; for (let i = 0; i < 4; i++) uv.setXY(i, (tile % 4) / 4 + 0.004 + uv.getX(i) * 0.242, 1 - (Math.floor(tile / 4) + 1) / 4 + 0.004 + uv.getY(i) * 0.242); return q; };
    wm.side = THREE.DoubleSide; const walls: THREE.BufferGeometry[] = [], wall = (w: number, h: number, x: number, z: number, ry: number, tile = 8, y = h / 2) => { walls.push(face(w, h, tile).rotateY(ry).translate(x, y, z)); };
    for (let i = 0; i < 4; i++) { wall(4, 4.2, -6 + i * 4, -4.5, 0); if (i < 2) { wall(4.5, 4.2, -8, -2.25 + i * 4.5, Math.PI / 2); wall(4.5, 4.2, 8, -2.25 + i * 4.5, Math.PI / 2); } }
    wall(4.6, 4.2, -5.7, 4.5, 0); wall(4.6, 4.2, 5.7, 4.5, 0); wall(6.8, 0.8, 0, 4.5, 0, 0, 3.8);
    const wallMesh = new THREE.Mesh(mergeGeometries(walls), wm); wallMesh.castShadow = wallMesh.receiveShadow = true; g.add(wallMesh);
    const roof = new THREE.PlaneGeometry(17, 10.4, 68, 1); roof.rotateX(-Math.PI / 2); const rp = roof.attributes.position!; for (let i = 0; i < rp.count; i++) rp.setY(i, 4.75 - rp.getZ(i) * 0.05 + Math.sin(i % 69 * 1.57) * 0.05);
    roof.computeVertexNormals(); const rm = new THREE.Mesh(roof, new THREE.MeshStandardMaterial({ color: 0x93a09f, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide })); rm.castShadow = true; rm.position.z = -0.75; g.add(rm);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshStandardMaterial({ color: 0xa79d8d, roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.05, 3); floor.receiveShadow = true; g.add(floor);
    const s = this.board(7.6, 1.35, [{ text: `مخزن ${BRAND.sign}`, size: 104 }], BRAND.colorCss, '#f3f5f0'); s.position.set(0, 4.85, 4.75); g.add(s);
    if (this.level.festive) { this.lanterns(g, [-8, 4.3, 5], [0, 4.1, 5.2], 12); this.lanterns(g, [0, 4.1, 5.2], [8, 4.3, 5], 12); }
    this.group.add(g); g.updateMatrixWorld(true);
    const put = (n: string, x: number, y: number, z: number, h = 0, k = 1, col?: number) => { const v = g.localToWorld(new THREE.Vector3(x, y, z)); this.props.put(n, v.x, v.y, v.z, h + g.rotation.y, k, col); };
    for (let x = 0; x < 9; x++) for (let z = 0; z < 3; z++) for (let y = 0; y < 5 - z; y++) put('crate', -4.8 + x * 0.6 + (x > 4 ? 4.6 : 0), 0.06 + y * 0.38, -3.7 + z * 0.65, 0, 1);
    for (let i = 0; i < 6; i++) put('crate', 4.3 + (i % 3) * 0.6, 0.06 + Math.floor(i / 3) * 0.38, 5.4);
    put('barrel', -7, 0, 5.6, 0, 1, 0x2f6fa3); put('barrel', -6.3, 0, 5.9, 0, 1, 0x2f6fa3); put('palmTrunk', -10, 0, 6, 0, 0.9); put('palmLeaf', -10, 0, 6, 0, 0.9);
    const person = (look: 'umKhalil' | 'crewMan' | 'crewWoman', x: number, z: number, h: number, dye: number) => { const v = g.localToWorld(new THREE.Vector3(x, 0.05, z)), q = this.crowd.add(r, look, v.x, v.z, h + g.rotation.y); q.dye.set(dye); q.y = 0.05; return q; };
    return { pose: p, umKhalil: person('umKhalil', -1.6, 6.6, 0.15, 0x3c2a3c), hamoudeh: person('crewMan', 1.9, 6.2, -0.2, 0x4a5d73), layan: person('crewWoman', 3.0, 6.7, -0.5, 0x6d5a78) };
  }
  private makeSite(p: Pose, s: number, c: P, name: string, r: () => number): Site {
    const g = new THREE.Group(); g.position.set(c[0], 0, c[1]); g.rotation.y = Math.atan2(-p.rx, -p.rz);
    if (!this.level.lots) this.stand(g, name);
    this.group.add(g); g.updateMatrixWorld(true);
    const at = (x: number, z: number) => g.localToWorld(new THREE.Vector3(x, 0, z));
    if (!this.level.lots) for (let i = 0; i < 9; i++) { const v = at(1.2 + (i % 3) * 0.62, -0.9 + Math.floor(i / 6) * 0.65); this.props.put('crate', v.x, (Math.floor(i / 3) % 2) * 0.38, v.z, g.rotation.y); }
    const per = (look: 'crewMan' | 'crewWoman', x: number, z: number, dye: number) => { const v = at(x, z), q = this.crowd.add(r, look, v.x, v.z, g.rotation.y); q.dye.set(dye); return q; };
    return { s, pose: this.lane(s), center: c, crew: { samar: per('crewWoman', -1.6, 0.1, 0x8a5a4a), hamoudeh: per('crewMan', 1.0, 1.2, 0x4a5d73), layan: per('crewWoman', 2.6, 0.9, 0x6d5a78) } };
  }
  /** خيمة التوزيع: شادر ولافتة وطاولة. */
  private stand(g: THREE.Group, name: string) {
    g.add(this.tarp(7, 4.4, 2.85, BRAND.color));
    const pole = new THREE.CylinderGeometry(0.045, 0.045, 2.8, 8), pm = new THREE.MeshStandardMaterial({ color: 0x9a7850 });
    for (const x of [-3.3, 3.3]) for (const z of [-2, 2]) { const m = new THREE.Mesh(pole, pm); m.position.set(x, 1.4, z); m.castShadow = true; g.add(m); }
    const b = this.board(4.6, 0.68, [{ text: `نقطة توزيع ${name}`, size: 92, color: BRAND.colorCss }], '#f3f5f0', BRAND.colorCss); b.position.set(0, 3.2, 2.2); g.add(b);
    if (this.level.festive) { this.lanterns(g, [-3.4, 2.75, 2.3], [3.4, 2.75, 2.3], 11); this.lanterns(g, [-3.3, 2.7, -1.9], [3.3, 2.7, 2], 10); for (const x of [-7.5, 7.5]) this.lanterns(g, [x * 0.45, 2.8, 2], [x, 3.6, 4.2], 6); }
    const t = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.8), new THREE.MeshStandardMaterial({ color: 0x9a7850 })); t.position.set(-1.6, 0.8, 0.9); t.castShadow = true; g.add(t);
    const sk = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.72, 0.7), new THREE.MeshStandardMaterial({ color: BRAND.color, roughness: 0.9 })); sk.position.set(-1.6, 0.41, 0.9); g.add(sk);
  }
  /** حبال فوانيس للعيد: مصابيح ملونة على سلك متدلٍّ. */
  private lanterns(g: THREE.Group, a: [number, number, number], b: [number, number, number], n: number) {
    const cols = [0xe2574c, 0xf0b43c, 0x3fa58d, 0x5b86c9], parts: THREE.BufferGeometry[] = [], pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.45; pts.push(new THREE.Vector3(x, y, z)); if (i === 0 || i === n) continue;
      for (const [r0, r1, h, dy, c] of [[0.05, 0.1, 0.06, -0.1, 0x5a4326], [0.1, 0.075, 0.18, -0.22, cols[i % 4]!], [0.075, 0.03, 0.05, -0.335, 0x5a4326]] as const) { const q = new THREE.CylinderGeometry(r0, r1, h, 6).toNonIndexed(); q.translate(x, y + dy, z); const k = new THREE.Color(c); q.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: q.attributes.position!.count }, () => k.toArray()).flat(), 3)); parts.push(q); }
    }
    g.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.16, roughness: 0.5 })), new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x3a342d })));
  }
  private makeGarden(c: P, R: number, r: () => number) {
    const I = this.props, ok = (x: number, z: number, m = 3) => this.roads.nearest(x, z, true)!.d > m;
    const lawn = new THREE.Mesh(new THREE.CircleGeometry(Math.min(R * 0.8, this.roads.nearest(c[0], c[1], true)!.d - 3), 40), new THREE.MeshStandardMaterial({ color: 0x9aa06a, roughness: 1, transparent: true, opacity: 0.55, alphaMap: soft(1), depthWrite: false })); lawn.rotation.x = -Math.PI / 2; lawn.position.set(c[0], 0.02, c[1]); lawn.receiveShadow = true; this.group.add(lawn);
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, q = R * (i % 2 ? 0.86 : 0.62), x = c[0] + Math.cos(a) * q, z = c[1] + Math.sin(a) * q; if (!ok(x, z)) continue; const s = 0.85 + r() * 0.35, h = r() * 6; I.put('palmTrunk', x, 0, z, h, s); I.put('palmLeaf', x, 0, z, h, s); }
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, x = c[0] + Math.cos(a) * R * 0.74, z = c[1] + Math.sin(a) * R * 0.74; if (ok(x, z)) I.put('bench', x, 0, z, Math.atan2(c[0] - x, c[1] - z)); }
    I.put('swing', c[0] + 9, 0, c[1] - 7, 0.6); I.put('swing', c[0] - 11, 0, c[1] + 6, 1.4);
    for (let i = 0; i < 5; i++) { const a = r() * 6.28; this.kids.push({ p: this.crowd.add(r, i % 2 ? 'girl' : 'boy', c[0], c[1]), a, r: 3 + r() * 4, c }); }
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + 1, x = c[0] + Math.cos(a) * R * 0.6, z = c[1] + Math.sin(a) * R * 0.6; if (ok(x, z)) this.crowd.add(r, pick(r, ['woman', 'elder', 'man'] as const), x, z, r() * 6); }
  }

  /** يحرّر ذاكرة كرت الشاشة عند تبديل المهمة. */
  dispose() {
    purge(this.group);
    this.sun.shadow.map?.dispose();
  }
  private blocks!: THREE.Group;
  /** كتل المباني التي ابتلعها الغبار تمامًا لا تُرسم، والبعيدة تُرسم من نسختها الخفيفة. */
  haze(eye: THREE.Vector3, fog: number) {
    const R = 2.15 / fog;
    for (const o of this.blocks.children) { const b = (o as THREE.Mesh).geometry.boundingSphere!, d = b.center.distanceTo(eye) - b.radius, far = o.userData.far as THREE.Mesh | undefined; if (o.userData.twin) continue; if (!far) { o.visible = d < R; continue; }
      const lite = d > (far.visible ? FAR - 12 : FAR); far.visible = lite && d < R; o.visible = !lite; }
  }
  setZone(site: Site | null) {
    this.zone.visible = !!site;
    if (site) { this.zone.position.set(site.pose.x, 0, site.pose.z); this.zone.rotation.y = site.pose.h; this.lamp?.position.set(site.center[0], 4.4, site.center[1]); }
  }
  update(dt: number, x: number, z: number, avoid: (p: Person) => void, view: Parameters<Crowd['update']>[4] = null) {
    this.t += dt; for (const m of [this.rain, this.sea, this.smoke, this.motes]) if (m) (m.material as THREE.ShaderMaterial).uniforms.t!.value = this.t;
    for (const w of this.sway) w.o.position.y = w.y + Math.sin(this.t * 0.9 + w.k) * (w.y > 6 ? 0.5 : 0.05);
    for (const w of this.walkers) {
      if (w.pause && w.pause > 0) { w.pause -= dt; continue; }
      w.s += w.v * dt; if (w.s > w.path.length - 8) w.s = 8;
      const q = w.path.at(w.s), n = this.roads.nearest(q.x, q.z)!, o = n.hw + 1.75;
      const tx = q.x - q.dz * o, tz = q.z + q.dx * o, near = this.roads.nearest(tx, tz);
      w.p.visible = !!near && near.d > 1.2; // لا يمشي أحد وسط التقاطع
      w.p.x = tx; w.p.z = tz; w.p.h = Math.atan2(q.dx, q.dz);
    }
    for (const k of this.kids) { k.a += dt * 0.42; const wob = Math.sin(this.t * 0.7 + k.r) * 1.6, x0 = k.p.x, z0 = k.p.z; k.p.x = k.c[0] + Math.cos(k.a) * (k.r + wob); k.p.z = k.c[1] + Math.sin(k.a) * (k.r + wob); k.p.h = Math.atan2(k.p.x - x0, k.p.z - z0); k.p.stride = 1.1; }
    if (this.kids[0]) { const k = this.kids[0].p; this.ball.position.set(k.x + Math.sin(k.h) * 0.9, 0.14 + Math.abs(Math.sin(this.t * 4)) * 0.16, k.z + Math.cos(k.h) * 0.9); }
    for (const p of this.crowd.people) if (p.y < 0.2) avoid(p);
    for (const q of [...this.kids, ...this.walkers]) this.around(q.p);
    { // الظل يتحرك بخطوات بكسل كاملة فلا ترتجف حوافه
      const c = this.sun.shadow.camera, px = (c.right - c.left) / this.sun.shadow.mapSize.x, d = this.sun.userData.dir as THREE.Vector3, rx = new THREE.Vector3(0, 1, 0).cross(d).normalize(), uy = d.clone().cross(rx), T = new THREE.Vector3(x, 0, z), u = T.dot(rx), v = T.dot(uy), w = T.dot(d); T.copy(rx).multiplyScalar(Math.round(u / px) * px).addScaledVector(uy, Math.round(v / px) * px).addScaledVector(d, w); this.sun.target.position.copy(T); }
    this.sun.position.copy(this.sun.userData.dir as THREE.Vector3).multiplyScalar(110).add(this.sun.target.position);
    if (this.zone.visible) { const k = 0.5 + 0.5 * Math.sin(this.t * 3); (this.zone.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.opacity = 0.2 + k * 0.16; }
    this.crowd.update(dt, x, z, 85, view);
  }
}

/** منطقة الوقوف: إطار مرسوم على الأرض، وستارة ضوء خفيفة تُرى من بعيد. */
function makeZone() {
  const g = new THREE.Group(), w = 4.6, l = 15, pos: number[] = [], t = 0.22;
  const bar = (x: number, z: number, a: number, b: number) => { for (const [u, v] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) pos.push(x + (u! * a) / 2, 0.05, z + (v! * b) / 2); };
  bar(-w / 2, 0, t, l); bar(w / 2, 0, t, l); bar(0, -l / 2, w, t); bar(0, l / 2, w, t); for (let i = -3; i <= 3; i++) bar(0, i * 2, w * 0.55, 0.12);
  const a = new THREE.BufferGeometry(); a.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m1 = new THREE.Mesh(a, new THREE.MeshBasicMaterial({ color: 0xffd76a, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -80, transparent: true, opacity: 0.95, depthWrite: false })); m1.renderOrder = -3;
  const p2: number[] = [], c2: number[] = [], H = 3.4, k = [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]];
  for (let i = 0; i < 4; i++) { const p = k[i]!, q = k[(i + 1) % 4]!; for (const [v, y] of [[p, 0], [q, 0], [q, H], [p, 0], [q, H], [p, H]] as [number[], number][]) { p2.push(v[0]!, y, v[1]!); c2.push(1, 1, 1, y ? 0 : 1); } }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(c2, 4));
  g.add(m1, new THREE.Mesh(b, new THREE.MeshBasicMaterial({ color: 0xffd76a, vertexColors: true, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, fog: false })));
  g.visible = false; return g;
}

/** سماء مصوّرة: الشمس في منتصف الصورة، فتُدار حتى تطابق اتجاه الظلال، ويذوب أفقها في الغبار. */
function photoSky(sun: THREE.Vector3, fog: number, photo: THREE.Texture, night: boolean) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { map: { value: photo }, haze: { value: new THREE.Color(fog) }, turn: { value: Math.atan2(sun.z, sun.x) }, gain: { value: !night ? new THREE.Vector3(1.75, 1.75, 1.75) : photo.userData.day ? new THREE.Vector3(0.05, 0.062, 0.1) : new THREE.Vector3(1.15, 1.15, 1.15) } },
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 d; uniform sampler2D map; uniform vec3 haze; uniform float turn; uniform vec3 gain;
void main(){ vec3 v=normalize(d); float a=(atan(v.z,v.x)-turn)/6.2831853; vec2 uv=vec2(fract(a+.5),asin(clamp(v.y,0.,1.))/1.5707963);
 vec3 c=textureLod(map,uv,0.).rgb*gain; c=mix(c,vec3(dot(c,vec3(.33))),.12); c=mix(haze,c,smoothstep(-.02,.24,v.y)*.94); gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), m); s.frustumCulled = false; s.renderOrder = 10; return s;
}
export function makeSky(sun: THREE.Vector3, top: number, low: number, fog: number, cover = 0, night = false, photo: THREE.Texture | null = null) {
  if (photo) return photoSky(sun, fog, photo, night);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: sun }, top: { value: new THREE.Color(top) }, low: { value: new THREE.Color(low) }, haze: { value: new THREE.Color(fog) }, cover: { value: cover }, night: { value: night ? 1 : 0 } },
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 sun,top,low,haze; uniform float cover,night;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(low,top,smoothstep(.02,.55,y)); c=mix(haze,c,smoothstep(-.01,.13,v.y));
 vec2 u=v.xz/(y+.16); float k=smoothstep(.5,.82,fb(u*.8+3.)); float lit=.5+.5*fb(u*.8+3.-sun.xz*.25); k=mix(k,smoothstep(.15,.75,fb(u*.55)),cover); vec3 cl=mix(mix(vec3(.86,.83,.8),vec3(1.05,1.,.93),lit),mix(vec3(.36,.41,.46),vec3(.72,.76,.79),fb(u*1.3+1.)),cover); cl=mix(cl,vec3(.10,.14,.24)*(.7+lit*.6),night); c=mix(c,cl,k*mix(.75,.9,cover)*smoothstep(.05,.3,y));
 vec2 sg=v.xz/(abs(v.y)+.35)*70.; vec2 si=floor(sg); float st=step(.985,h(si))*smoothstep(.32,.0,length(fract(sg)-.5-(vec2(h(si+3.),h(si+9.))-.5)*.5)); c+=night*st*(1.-k)*smoothstep(.06,.3,v.y)*vec3(.95,.97,1.)*(.5+h(si+5.));
 float s=max(dot(v,sun),0.); c+=mix(vec3(1.,.82,.55)*(pow(s,900.)*4.+pow(s,24.)*.28+pow(s,5.)*.1)*(1.-cover),vec3(.85,.9,1.)*(smoothstep(.9993,.9996,s)*1.1+pow(s,60.)*.16),night);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), m); s.frustumCulled = false; s.renderOrder = 10; return s;
}
