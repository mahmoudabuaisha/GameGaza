import { clamp, damp, wrap } from '../core/math';
import type { P } from '../world/roads';

export interface VehicleSpec {
  wheelbase: number; hitch: number; front: number; rear: number; width: number;
  mass: number; engine: number; maxSpeed: number; maxSteer: number; brake: number; grip: number; stability: number; cap?: number; perk?: string;
}
export interface TrailerSpec {
  /** المسافة من المفصل إلى محور المقطورة */
  length: number; front: number; rear: number; width: number; mass: number; maxAngle: number;
}
/** خلاصة ترتيب الحمولة، تؤثر مباشرة في السحب والثبات. */
export interface Load { mass: number; front: number; side: number; cg: number; /** مقدار حرية السائل في الخزان، 0 صلب */ fluid?: number }
export interface DriveInput { steer: number; gas: number; brake: number; reverse: number }
export interface Surroundings {
  push(x: number, z: number): P | null;
  /** 0 إسفلت سليم … 1 رمل عميق */
  soft(x: number, z: number): number;
}
export interface Body {
  x: number; z: number; h: number; v: number; steer: number; th: number;
  lat: number; long: number;
  roll: number; rollV: number; pitch: number; pitchV: number;
  tRoll: number; tRollV: number; tPitch: number; tPitchV: number;
  /** نسبة خطر انقلاب المقطورة، 1 يعني رفع العجلات */
  tip: number; /** إزاحة الماء داخل الخزان: ‎+1 يسارًا */ slosh: number; sloshV: number; jack: boolean; hit: number; offroad: number;
}

export const newBody = (x: number, z: number, h: number): Body => ({
  x, z, h, v: 0, steer: 0, th: h, lat: 0, long: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0,
  tRoll: 0, tRollV: 0, tPitch: 0, tPitchV: 0, tip: 0, slosh: 0, sloshV: 0, jack: false, hit: 0, offroad: 0,
});
export const STEP = 1 / 60;

/** x,z هما موضع المحور الخلفي؛ h=0 يعني الاتجاه نحو ‎+z، وh موجبة يسارًا. */
export function hitchPoint(b: Body, s: VehicleSpec): P { return [b.x - Math.sin(b.h) * s.hitch, b.z - Math.cos(b.h) * s.hitch]; }
export function trailerAxle(b: Body, s: VehicleSpec, t: TrailerSpec): P {
  const [hx, hz] = hitchPoint(b, s);
  return [hx - Math.sin(b.th) * t.length, hz - Math.cos(b.th) * t.length];
}
export function local(x: number, z: number, h: number, fwd: number, left: number): P {
  const sn = Math.sin(h), cs = Math.cos(h);
  return [x + sn * fwd + cs * left, z + cs * fwd - sn * left];
}

export function stepBody(b: Body, s: VehicleSpec, t: TrailerSpec, load: Load, inp: DriveInput, w: Surroundings, dt = STEP) {
  const v0 = b.v, av = Math.abs(v0);
  const mass = s.mass + t.mass + load.mass, over = clamp((load.mass - (s.cap ?? 1e9)) / (s.cap ?? 1), 0, 1), fluid = load.fluid ?? 0;
  // --- التوجيه: يضيق مع السرعة حتى تبقى القيادة سلسة ولا تنقلب من لمسة
  const limit = Math.min(s.maxSteer, Math.atan((s.wheelbase * s.grip * (1 - fluid * 0.12)) / Math.max(1, v0 * v0)));
  const target = clamp(inp.steer, -1, 1) * limit;
  const rate = (Math.abs(target) < Math.abs(b.steer) ? 3.4 : 1.9) * dt;
  b.steer += clamp(target - b.steer, -rate, rate);

  // --- القوى الطولية
  b.offroad = w.soft(b.x, b.z) * (s.perk === 'mud' ? 0.35 : 1);
  const traction = clamp(1 + load.front * 0.28, 0.7, 1.2) * (1 - b.offroad * 0.35) * (1 - over * 0.45);
  let f = 0;
  if (inp.gas > 0 && v0 > -0.3) f += inp.gas * s.engine * traction * clamp(1.15 - v0 / s.maxSpeed, 0, 1);
  if (inp.reverse > 0 && inp.gas <= 0) {
    if (v0 > 0.4) f -= s.brake * mass * 0.75;
    else f -= inp.reverse * s.engine * 0.6 * traction * clamp(1.1 - av / 2.8, 0, 1);
  }
  if (inp.gas > 0 && v0 <= -0.3) f += s.brake * mass * 0.7;
  let a = f / mass;
  const resist = (inp.brake > 0 ? inp.brake * s.brake * (1 - over * 0.25) : 0) + 0.28 + av * 0.045 + av * av * 0.0025 + b.offroad * av * 0.35;
  const dv = resist * dt;
  b.v += a * dt;
  if (Math.abs(b.v) <= dv && f === 0) b.v = 0;
  else b.v -= Math.sign(b.v) * Math.min(dv, Math.abs(b.v));
  a = (b.v - v0) / dt;

  // --- نموذج الدراجة + مقطورة مربوطة بمفصل
  const yaw = (b.v * Math.tan(b.steer)) / s.wheelbase;
  const phi0 = wrap(b.h - b.th);
  const tyaw = (b.v * Math.sin(phi0) - s.hitch * yaw * Math.cos(phi0)) / t.length;
  const push = b.slosh * fluid * 0.05 * clamp(b.v / 6, -1, 1), hm = b.h + yaw * dt * 0.5;
  b.x += Math.sin(hm) * b.v * dt;
  b.z += Math.cos(hm) * b.v * dt;
  b.h += yaw * dt;
  b.th += (tyaw + push) * dt;
  b.jack = false;
  const phi = wrap(b.h - b.th);
  if (Math.abs(phi) > t.maxAngle) {
    b.th = b.h - Math.sign(phi) * t.maxAngle;
    if (Math.abs(phi) > Math.abs(phi0)) { b.jack = true; b.v *= Math.exp(-14 * dt); }
  }

  // --- الجدران: زوايا المركبة ثم زاويتا المقطورة الخلفيتان
  b.hit = 0;
  const hw = s.width / 2, tw = t.width / 2;
  for (const [fw, l] of [[s.front, hw], [s.front, -hw], [-s.rear, hw], [-s.rear, -hw]] as const) {
    const p = local(b.x, b.z, b.h, fw, l), q = w.push(p[0], p[1]);
    if (!q) continue;
    b.x += q[0]; b.z += q[1];
    const rx = p[0] - b.x, rz = p[1] - b.z;
    b.h += clamp((rz * q[0] - rx * q[1]) / (rx * rx + rz * rz + 1), -0.03, 0.03);
    const m = Math.hypot(q[0], q[1]) || 1, into = -(Math.sin(b.h) * q[0] + Math.cos(b.h) * q[1]) / m * Math.sign(b.v || 1);
    if (into > 0) { b.hit = Math.max(b.hit, into * Math.abs(b.v)); b.v *= 1 - clamp(into, 0, 1) * 0.55; }
    b.v *= 1 - 0.6 * dt;
  }
  const [hx, hz] = hitchPoint(b, s);
  for (const l of [tw, -tw]) {
    const p = local(hx, hz, b.th, -(t.length + t.rear), l), q = w.push(p[0], p[1]);
    if (!q) continue;
    const rx = p[0] - hx, rz = p[1] - hz;
    b.th += clamp((rz * q[0] - rx * q[1]) / (rx * rx + rz * rz), -0.05, 0.05);
    const ph = wrap(b.h - b.th);
    if (Math.abs(ph) > t.maxAngle) b.th = b.h - Math.sign(ph) * t.maxAngle;
    if (b.v < 0) b.v *= Math.exp(-6 * dt);
    b.v *= 1 - 0.8 * dt;
  }
  b.h = wrap(b.h);
  b.th = wrap(b.th);

  // --- التعليق (للشكل ولحساب خطر الانقلاب)
  b.lat = damp(b.lat, b.v * yaw, 10, dt);
  b.long = damp(b.long, a, 8, dt);
  spring(b, 'roll', 'rollV', b.lat * 0.012 / s.stability, 55, 8, dt);
  spring(b, 'pitch', 'pitchV', -b.long * 0.011, 60, 8, dt);
  const tLat = b.v * tyaw;
  const track = t.width * 0.5;
  // الماء بندول بطيء: يتأخر عن اللفة ثم يرتد، فيدفع المقطورة بعد انتهائها
  if (fluid > 0) { b.sloshV += (-12 * b.slosh - 0.9 * b.sloshV - tLat * 1.9 * fluid) * dt; b.slosh = clamp(b.slosh + b.sloshV * dt, -1, 1); if (Math.abs(b.slosh) === 1) b.sloshV *= -0.2; } else b.slosh = b.sloshV = 0;
  const side = clamp(load.side + b.slosh * fluid * 0.8, -1, 1);
  // الميل الجانبي للحمولة يقرّب المقطورة من الانقلاب في اتجاه واحد
  b.tip = damp(b.tip, Math.abs((tLat * load.cg) / (9.81 * track * 0.85) - side * 0.5), 9, dt);
  spring(b, 'tRoll', 'tRollV', tLat * 0.014 * (0.6 + load.cg) - side * 0.035, 45, 6, dt);
  spring(b, 'tPitch', 'tPitchV', load.front * 0.012 - b.long * 0.006, 50, 7, dt);
}
type K = 'roll' | 'pitch' | 'tRoll' | 'tPitch';
function spring(b: Body, p: K, v: `${K}V`, target: number, k: number, c: number, dt: number) {
  b[v] += ((target - b[p]) * k - b[v] * c) * dt;
  b[p] = clamp(b[p] + b[v] * dt, -0.22, 0.22);
}

export interface Pothole { x: number; z: number; r: number; depth: number; in?: number; /** بركة ماء: ترشّ بدل أن تخبط */ wet?: boolean }
/** يرجع شدة الخبطة الجديدة ونصيب الحمولة منها (عجلات المقطورة فقط)، ويهز التعليق. */
export function hitPotholes(b: Body, s: VehicleSpec, t: TrailerSpec, holes: Pothole[]): { force: number; cargo: number; splash: number } {
  const out = { force: 0, cargo: 0, splash: 0 };
  const [ax, az] = trailerAxle(b, s, t);
  const hw = s.width / 2 - 0.12, tw = t.width / 2;
  const wheels: [number, number, number, number, boolean][] = [];
  for (const l of [hw, -hw]) {
    wheels.push([...local(b.x, b.z, b.h, s.wheelbase, l), 1, l, false], [...local(b.x, b.z, b.h, 0, l), -1, l, false]);
  }
  for (const l of [tw, -tw]) wheels.push([...local(ax, az, b.th, 0, l), 0, l, true]);
  for (const h of holes) {
    if (Math.abs(h.x - b.x) > 10 || Math.abs(h.z - b.z) > 10) { h.in = 0; continue; }
    let mask = 0;
    wheels.forEach(([x, z, end, side, tr], i) => {
      if (Math.hypot(x - h.x, z - h.z) > h.r) return;
      mask |= 1 << i;
      if ((h.in ?? 0) & (1 << i)) return;
      if (h.wet) out.splash = Math.max(out.splash, clamp((Math.abs(b.v) - 1.5) / 7, 0, 1.4));
      const force = (h.wet ? 0.25 : 1) * h.depth * clamp((Math.abs(b.v) - 1.2) / 8, 0, 1.6);
      if (tr) { b.tRollV += Math.sign(side) * force * -1.5; b.tPitchV += force * 0.8; }
      else { b.rollV += Math.sign(side) * force * -1.2; b.pitchV += end * force * 0.9; }
      if (tr) out.cargo = Math.max(out.cargo, force);
      out.force = Math.max(out.force, force);
    });
    h.in = mask;
  }
  return out;
}
