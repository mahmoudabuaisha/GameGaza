import type { TrailerSpec, VehicleSpec } from '../vehicles/physics';
import type { AidType } from './aid';
export type VehicleId = 'pickup' | 'tuktuk' | 'donkey' | 'tractor' | 'van' | 'double' | 'truck' | 'reefer';
export interface Vehicle extends VehicleSpec {
  name: string; note: string; price: number;
  /** حمولة مريحة بالكيلو؛ فوقها يضعف السحب والفرامل */
  cap: number;
  /** ارتفاع إضافي للكاميرا خلف المركبات العالية */
  cam: number;
  /** نبرة المحرك، وصفر يعني حوافر */
  pitch: number;
  perk?: 'crew' | 'cool' | 'mud' | 'animal';
}
export const VEHICLES: Record<VehicleId, Vehicle> = {
  pickup: { name: 'البكب الأبيض', note: 'رفيق البداية: شاطر بكل إشي ومش خارق بولا إشي.', price: 0, cap: 650, cam: 0, pitch: 1, wheelbase: 3.05, hitch: 1.35, front: 3.95, rear: 1.2, width: 1.86, mass: 1650, engine: 7400, maxSpeed: 15.5, maxSteer: 0.62, brake: 6.4, grip: 5.2, stability: 1 },
  donkey: { name: 'كارة الحمار نعناع', note: 'بطيء وهادي، ولفّته ضيقة. بيرتاح وبيشرب عند كل محطة.', price: 120, cap: 350, cam: 0, pitch: 0, perk: 'animal', wheelbase: 0.95, hitch: 0.72, front: 1.72, rear: 0.45, width: 0.95, mass: 260, engine: 1900, maxSpeed: 5, maxSteer: 0.62, brake: 3.6, grip: 4.4, stability: 1.1 },
  tuktuk: { name: 'التكتوك', note: 'بيلفّ على ورقة شجر، بس الثقيل بيتعبه.', price: 180, cap: 340, cam: 0, pitch: 1.65, wheelbase: 1.9, hitch: 0.95, front: 2.2, rear: 0.75, width: 1.3, mass: 480, engine: 3500, maxSpeed: 11.5, maxSteer: 0.72, brake: 5.2, grip: 4.4, stability: 0.8 },
  tractor: { name: 'التركتور', note: 'أقوى سحب، والرمل عنده زفتة. بس مش مستعجل.', price: 320, cap: 1200, cam: 0.2, pitch: 0.62, perk: 'mud', wheelbase: 2.15, hitch: 1.05, front: 2.85, rear: 0.85, width: 1.85, mass: 2100, engine: 11500, maxSpeed: 9.5, maxSteer: 0.8, brake: 5.2, grip: 5, stability: 1.2 },
  van: { name: 'الفان', note: 'حمّودة وليان راكبين معك، فالتوزيع أسرع.', price: 420, cap: 600, cam: 0.5, pitch: 1.1, perk: 'crew', wheelbase: 2.77, hitch: 1.25, front: 3.6, rear: 1.05, width: 1.8, mass: 1700, engine: 7300, maxSpeed: 15, maxSteer: 0.62, brake: 6.5, grip: 4.9, stability: 0.92 },
  double: { name: 'الدبل كابينة', note: 'أسرع وأثبت بكب، ودورانه أوسع.', price: 560, cap: 900, cam: 0.1, pitch: 0.92, wheelbase: 3.55, hitch: 1.35, front: 4.45, rear: 1.2, width: 1.9, mass: 1950, engine: 9800, maxSpeed: 17, maxSteer: 0.58, brake: 7.1, grip: 5.7, stability: 1.15 },
  truck: { name: 'الشاحنة الصغيرة', note: 'للحمولة الثقيلة، وفراملها محترمة.', price: 700, cap: 1500, cam: 0.6, pitch: 0.72, wheelbase: 3, hitch: 1.4, front: 4.05, rear: 1.25, width: 2, mass: 2900, engine: 13500, maxSpeed: 14.5, maxSteer: 0.66, brake: 6.9, grip: 5, stability: 1.25 },
  reefer: { name: 'شاحنة التبريد', note: 'بتحفظ الخضار والحليب طازة طول الطريق.', price: 900, cap: 1300, cam: 0.8, pitch: 0.76, perk: 'cool', wheelbase: 3, hitch: 1.4, front: 4.05, rear: 1.25, width: 2, mass: 3200, engine: 13800, maxSpeed: 14, maxSteer: 0.66, brake: 6.8, grip: 4.9, stability: 1.1 },
};
export type TrailerId = 'open' | 'tarp' | 'cage' | 'tank' | 'insulated';
export interface Trailer extends TrailerSpec {
  name: string; note: string; price: number; best: readonly AidType[];
  /** نصيب الحمولة من الماء، ومن التطاير، ومن فقدان الحرارة (1 = دون حماية) */
  wet: number; fall: number; cool: number;
}
const base = { length: 2.95, front: 1.75, rear: 1.6, width: 1.95, maxAngle: 1.12 };
export const TRAILERS: Record<TrailerId, Trailer> = {
  open: { ...base, name: 'خشبية مكشوفة', note: 'خفيفة وسهلة، بس لا بتحمي من ميّ ولا من حفر.', price: 0, mass: 380, best: ['dry'], wet: 1, fall: 1, cool: 1 },
  tarp: { ...base, name: 'مقطورة بشادر', note: 'الشادر بيرد الميّ والغبرة. صديقة الطحين والخبز.', price: 140, mass: 430, best: ['flour', 'bread', 'gift'], wet: 0.12, fall: 0.6, cool: 0.75 },
  cage: { ...base, name: 'قفص حديد', note: 'ولا حبّة بندورة بتطلع منه.', price: 180, mass: 520, best: ['veg', 'dry'], wet: 1, fall: 0.25, cool: 1 },
  tank: { ...base, name: 'خزان ميّ', note: 'للميّ وبس. كل ما كان مليان أكثر، ترجرج أقل.', price: 220, mass: 520, best: ['water'], wet: 0, fall: 1, cool: 1 },
  insulated: { ...base, name: 'مقطورة معزولة', note: 'الوجبة بتوصل كأنها عن النار.', price: 260, mass: 610, best: ['hot', 'milk', 'bread'], wet: 0.05, fall: 0.5, cool: 0.28 },
};
export const fits = (t: TrailerId, a: AidType) => (t === 'tank') === (a === 'water');

export type UpgradeId = 'brakes' | 'tyres' | 'tarp' | 'insulation' | 'crew';
export const UPGRADES: Record<UpgradeId, { name: string; note: string }> = {
  brakes: { name: 'الفرامل', note: 'وقفة أقصر وأنعم' },
  tyres: { name: 'العجلات', note: 'ثبات باللفّات، والحفر أخف على الحمولة' },
  tarp: { name: 'الشادر والحبال', note: 'ميّ أقل، وتطاير أقل' },
  insulation: { name: 'العزل', note: 'الوجبات بتضل سخنة أكثر' },
  crew: { name: 'همّة حمّودة وليان', note: 'تنزيل وتوزيع أسرع' },
};
export const UPGRADE_PRICES = [60, 120, 200] as const;
export type Upgrades = Record<UpgradeId, number>;
/** أثر الترقيات على مواصفات المركبة، دون تعديل الأصل. */
export function tuned(v: Vehicle, u: Upgrades): Vehicle {
  return { ...v, brake: v.brake * (1 + u.brakes * 0.09), grip: v.grip * (1 + u.tyres * 0.05), stability: v.stability * (1 + u.tyres * 0.04) };
}
export interface CargoCare { bump: number; wet: number; fall: number; cool: number; fresh: number }
export function care(v: Vehicle, t: Trailer, u: Upgrades): CargoCare {
  return { bump: 1 - u.tyres * 0.09, wet: t.wet * (1 - u.tarp * 0.25), fall: t.fall * (1 - u.tarp * 0.15), cool: t.cool * (1 - u.insulation * 0.18), fresh: v.perk === 'cool' ? 0.6 : 1 };
}
/** سرعة الفريق في التوزيع: 1 عادية، وأقل يعني أسرع. */
export const crewPace = (v: Vehicle, u: Upgrades) => Math.max(0.4, 1 - u.crew * 0.14 - (v.perk === 'crew' ? 0.15 : 0));
