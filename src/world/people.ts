import { translucent } from '../core/post';
import * as THREE from 'three';
import { Kit, lightShadow, type Vec3 } from './build';
import { ARM_L, ARM_R, DYE, HEAD, HEM, JACKET, LEG_L, LEG_R, PANTS, SHIRT, SKIN, STEP_L, STEP_R, THOBE, VEST, hand, head, shoe, tube, type HeadSpec, type Ring } from './body';
import { weather } from './surface';
import { coarse } from './props';
import { pick, type Rng } from '../core/math';

export type Look = 'man' | 'woman' | 'elder' | 'elderW' | 'boy' | 'girl' | 'crewMan' | 'crewWoman' | 'abuAbed' | 'umKhalil';
export const LOOKS: Look[] = ['man', 'woman', 'elder', 'elderW', 'boy', 'girl', 'crewMan', 'crewWoman', 'abuAbed', 'umKhalil'];
/** لون بشرة وسط يتدرّج لكل نسخة في الـ shader */ const TAN = 0xd6a783;
/** أجسام بمفاصل كاملة وملابس بثنيات، حسب العمر والدور. الطول بالمتر. */
export function figure(look: Look, vest: number): THREE.BufferGeometry {
  const k = new Kit(true), W = 0xffffff;
  const child = look === 'boy' || look === 'girl', female = look === 'woman' || look === 'elderW' || look === 'girl' || look === 'crewWoman' || look === 'umKhalil';
  const old = look === 'elder' || look === 'elderW' || look === 'umKhalil', crew = look.startsWith('crew') || look === 'abuAbed' || look === 'umKhalil';
  const robe = look === 'elder' || look === 'elderW' || look === 'woman' || look === 'umKhalil', stout = look === 'abuAbed' ? 1.18 : look === 'umKhalil' ? 1.12 : 1, belly = look === 'abuAbed' ? 0.03 : look === 'umKhalil' ? 0.012 : 0;
  const sh = (female ? 0.168 : 0.19) * (stout > 1 ? 1.06 : 1), hip = 0.082 * stout, wide = (r: Ring[], q = stout): Ring[] => r.map(([y, x, z, cx, cz]) => [y, x * q, z * q, cx ?? 0, (cz ?? 0) + (y > 0.85 && y < 1.25 ? belly : 0)]);
  // الساقان والحذاء
  for (const [s, L] of [[1, robe ? STEP_L : LEG_L], [-1, robe ? STEP_R : LEG_R]] as const) {
    const x = s * hip;
    if (!robe) k.add(tube(([[0.05, 0.053, 0.063, 0, -0.008], [0.09, 0.061, 0.069, 0, -0.008], [0.16, 0.057, 0.064, 0, -0.012], [0.32, 0.06, 0.067, 0, -0.016], [0.43, 0.06, 0.064, 0, -0.004], [0.49, 0.066, 0.071, 0, 0.004], [0.56, 0.067, 0.071, 0, 0.002], [0.72, 0.076, 0.085, 0, 0.002], [0.86, 0.084, 0.098], [0.93, 0.07, 0.085]] as Ring[]).map(([y, rx, rz, , z = 0]) => [y, rx * (0.5 + stout / 2), rz, x * (0.86 + 0.14 * Math.min(1, y / 0.5)), z]), 9, { fold: (a, y) => 0.0035 * Math.sin(a * 2 + y * 60) * (y < 0.2 || (y > 0.4 && y < 0.6) ? 1 : 0.4) }), W, { limb: L + PANTS });
    else k.cyl(0.036, 0.034, 0.2, old ? 0x57504a : 0x2f2b2b, { p: [x * 0.86, 0.17, -0.01], limb: L }, 7);
    const [c, so] = look === 'elder' ? [0x5b4030, 0x2a201a] : child ? [look === 'boy' ? 0x3f5d86 : 0xb45a6c, 0xe9e6df] : crew && !robe ? [0x4d4338, 0x201c19] : look === 'man' ? [0xc9c4b8, 0x8d887d] : [0x2a2523, 0x171412]; shoe(k, x * 0.86, c, so, L, child ? 1.2 : 1);
  }
  // الجذع أو الثوب
  if (robe) {
    const m = look === 'elder', hem = m ? 0.2 : 0.235;
    k.add(tube(wide([[0.06, hem, hem * 0.82], [0.1, hem * 0.99, hem * 0.8], [0.35, hem * 0.93, hem * 0.75], [0.62, m ? 0.178 : 0.2, 0.15], [0.86, m ? 0.17 : 0.183, 0.132], [1.022, m ? 0.168 : 0.166, 0.122]]), 24, { fold: (a, y) => (0.02 * Math.cos(a * 7 + 0.6) + 0.009 * Math.cos(a * 11 + 2)) * Math.max(0, 1 - y / 0.95) ** 1.2 }), W, { limb: (m ? DYE : THOBE) + HEM });
    k.add(tube(wide([[1.02, m ? 0.168 : 0.166, 0.122], [1.12, m ? 0.178 : 0.17, 0.124, 0, 0.004], [1.24, sh * 1.01, female ? 0.135 : 0.122, 0, female ? 0.012 : 0], [1.33, sh * 1.03, 0.112], [1.385, sh * 0.86, 0.092, 0, -0.004], [1.42, sh * 0.6, 0.078, 0, -0.005], [1.445, 0.085, 0.07, 0, -0.006], [1.47, 0.063, 0.062, 0, -0.008]]), 16, { fold: (a, y) => 0.003 * Math.cos(a * 5 + y * 26) * Math.min(1, (y - 1.02) * 9) }), W, { limb: m ? DYE : THOBE });
    if (m) k.add(tube([[0.72, 0.192, 0.15, 0, -0.004], [0.86, 0.187, 0.142], [1.02, 0.183, 0.135], [1.14, 0.19, 0.136], [1.25, 0.203, 0.134], [1.335, sh * 1.07, 0.122], [1.392, sh * 0.9, 0.1, 0, -0.006], [1.428, sh * 0.62, 0.085, 0, -0.008], [1.455, 0.08, 0.074, 0, -0.012]], 18, { fold: (a, y) => 0.004 * Math.cos(a * 4 + y * 18) }), W, { limb: JACKET });
  } else {
    const kind = look === 'man' || look === 'boy' ? SHIRT : DYE, long = look === 'girl' ? 0.56 : look === 'crewWoman' ? 0.6 : 0.82;
    k.add(tube(wide([[0.79, 0.135, 0.1], [0.84, 0.152, 0.116], [0.93, 0.15, 0.114]]), 12), W, { limb: PANTS });
    const hem: Ring[] = long < 0.7 ? [[long, look === 'girl' ? 0.225 : 0.2, look === 'girl' ? 0.19 : 0.17], [0.76, 0.182, 0.145], [0.93, 0.158, 0.12]] : [[0.82, 0.163, 0.124], [0.86, 0.168, 0.128], [0.96, 0.162, 0.12]];
    k.add(tube(wide([...hem, [1.06, female ? 0.146 : 0.163, 0.114], [1.17, female ? 0.158 : 0.176, 0.12, 0, 0.004], [1.25, sh * 1.01, female && !child ? 0.13 : 0.12, 0, 0.004], [1.33, sh * 1.03, 0.11], [1.385, sh * 0.86, 0.092, 0, -0.004], [1.42, sh * 0.6, 0.078, 0, -0.005], [1.445, 0.085, 0.07, 0, -0.006]]), 16, { fold: (a, y) => (long < 0.7 && y < 0.9 ? 0.014 * Math.cos(a * 7) * (0.95 - y) * 3 : 0.0045 * Math.cos(a * 4 + y * 34) * (y < 1.15 ? 1 : 0.4)) }), W, { limb: kind });
    if (look !== 'girl' && look !== 'crewWoman') k.add(tube([[1.425, 0.078, 0.073, 0, -0.008], [1.455, 0.068, 0.07, 0, -0.012], [1.478, 0.063, 0.066, 0, -0.016]], 12), W, { limb: DYE });
  }
  if (crew) {
    const vq = stout * (robe ? 1.1 : 1);
    k.add(tube(wide([[0.86, 0.178, 0.137], [0.9, 0.177, 0.135], [1.04, female ? 0.168 : 0.177, 0.13], [1.17, female ? 0.176 : 0.19, 0.135, 0, 0.004], [1.25, sh * 1.06, female ? 0.145 : 0.134, 0, 0.004], [1.335, sh * 1.06, 0.122], [1.392, sh * 0.88, 0.103, 0, -0.004], [1.427, sh * 0.62, 0.09, 0, -0.006], [1.45, 0.086, 0.08, 0, -0.008]], vq), 18, { fold: (a, y) => 0.003 * Math.cos(a * 4 + y * 20) }), vest, { limb: VEST });
    for (const s of [1, -1]) k.rbox(0.095, 0.1, 0.018, 0.006, vest, { p: [s * 0.088 * stout, 0.945, 0.128 * stout + belly], r: [0, s * 0.32, 0] });
  }
  // الذراعان: كتف مكوّر وكوع ورسغ
  for (const [s, L] of [[1, ARM_L], [-1, ARM_R]] as const) {
    const short = look === 'boy' || look === 'man' || look === 'girl', q = (0.5 + stout / 2) * (female && !child ? 0.92 : 1), X = (y: number) => s * (sh - 0.004 + (1.38 - y) * 0.07), arm = (r: [number, number, number, number?][]): Ring[] => r.map(([y, a, b, z]) => [y, a * q, b * q, X(y), z ?? 0]);
    k.add(tube(arm(short ? [[0.862, 0.02, 0.023, 0.004], [0.93, 0.029, 0.033], [1.02, 0.037, 0.04, -0.004], [1.09, 0.037, 0.038, -0.004], [1.19, 0.043, 0.047]] : [[0.856, 0.02, 0.023, 0.004], [0.9, 0.022, 0.025]]), 8), TAN, { limb: L + SKIN });
    k.add(tube(arm(short ? [[1.145, 0.053, 0.06], [1.17, 0.054, 0.061], [1.25, 0.053, 0.061], [1.31, 0.052, 0.062, -0.002], [1.36, 0.042, 0.053, -0.004], [1.392, 0.02, 0.028, -0.005]] : [[0.872, 0.03, 0.033, 0.002], [0.9, 0.034, 0.037], [0.93, 0.037, 0.041], [1.02, 0.044, 0.048, -0.002], [1.075, 0.044, 0.047, -0.004], [1.13, 0.048, 0.052, -0.002], [1.24, 0.051, 0.059], [1.31, 0.052, 0.062, -0.002], [1.36, 0.042, 0.053, -0.004], [1.392, 0.02, 0.028, -0.005]]), 9, { fold: (a, y) => 0.0032 * Math.sin(a + y * 85) }), W, { limb: L + (look === 'elder' ? JACKET : look === 'man' || look === 'boy' ? SHIRT : DYE) });
    hand(k, TAN, X(0.86), 0.868, s, L + SKIN, 0.004);
  }
  const spec: Partial<HeadSpec> = {
    man: { cover: 'short' as const, beard: 0x2b1f18, stubble: true }, boy: { cover: 'short' as const }, girl: { cover: 'girl' as const, hair: 0x33211a }, crewMan: { cover: 'short' as const, beard: 0x2a1d16, moustache: 0x2a1d16 }, woman: { cover: 'hijab' as const },
    crewWoman: { cover: 'hijab' as const, cloth: 0xd6c9ae }, elderW: { cover: 'hijab' as const }, umKhalil: { cover: 'hijab' as const, cloth: 0xddd6c6, wide: 1.07 }, elder: { cover: 'kufiya' as const, cloth: 0xe0dace, beard: 0xe0dbd0, moustache: 0xd9d3c7 }, abuAbed: { cover: 'cap' as const, cloth: 0xc7a24a, moustache: 0x3a2f28, hair: 0x4a4038, wide: 1.08 },
  }[look];
  head(k, { skin: TAN, hair: 0x2a1e17, code: true, hy: 1.6, female, child, old, cover: 'none', ...spec });
  if (look === 'elder' || look === 'elderW') k.cyl(0.011, 0.009, 0.8, 0x6e4a2c, { p: [-0.238, 0.4, 0.13], limb: 0 }, 7).add(new THREE.TorusGeometry(0.042, 0.012, 6, 10, Math.PI), 0x6e4a2c, { p: [-0.238, 0.8, 0.088], r: [0, Math.PI / 2, 0], limb: 0 });
  if (look === 'boy') { k.rbox(0.25, 0.31, 0.12, 0.045, 0x2f6fa3, { p: [0, 1.17, -0.175] }).rbox(0.19, 0.14, 0.05, 0.02, 0x27598a, { p: [0, 1.1, -0.24] }); for (const s of [1, -1]) k.rbox(0.032, 0.3, 0.012, 0.005, 0x27598a, { p: [s * 0.1, 1.24, 0.118], r: [-0.12, 0, 0] }); }
  const g = k.build();
  { const l = g.attributes.limb!, tag = child ? 100 : female ? 200 : 0; for (let i = 0; i < l.count; i++) l.setX(i, l.getX(i) + tag); } // المئات: طول الجسم
  if (child) { // رأس أكبر نسبيًا للأطفال
    g.scale(0.72, 0.68, 0.72); const p = g.attributes.position!, l = g.attributes.limb!, c = 1.6 * 0.68 - 0.09; for (let i = 0; i < p.count; i++) if (l.getX(i) % 10 === HEAD) p.setXYZ(i, p.getX(i) * 1.2, c + (p.getY(i) - c) * 1.27, p.getZ(i) * 1.2);
  } else if (female) g.scale(0.95, 0.94, 0.95);
  return g;
}

export interface Person { look: Look; x: number; y: number; z: number; h: number; tilt: number; scale: number; dye: THREE.Color; phase: number; stride: number; /** 0 عادي، 1 يحمل، 2 يلوّح، 3 يحمل جالونات */ pose: number; visible: boolean }
const DYES = [0x5f7f95, 0x8a4a3c, 0x6b7f56, 0xb08a4c, 0x4c4560, 0x7c5a72, 0x3f6b66, 0xa9623a, 0x8d8573, 0x394f6d];
const ROBES = [0x2f2b3a, 0x6a3f4c, 0x35565f, 0x55583f, 0x7a6248, 0x2b3a5a, 0x7a4a34];

/** مفاصل الجسم: كتف وكوع وورك وركبة ورأس، ومعها حركة الوقوف. مشتركة بين الرسم والظل. */
const RIG = `attribute float limb; attribute vec3 iAnim; attribute vec3 iDye;
float H; float code(float l){ H=l>199.?.94:l>99.?.68:1.; return mod(l+.01,100.)-.01; }
struct Rig { mat3 turn; float a, b, pv, jt, kind; };
mat3 rx(float a){float s=sin(a),c=cos(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 ry(float a){float s=sin(a),c=cos(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
Rig rig(float l, vec3 an, vec3 dye){
 Rig r; float lb=mod(code(l)+.01,10.); r.kind=lb; r.a=0.; r.b=0.; r.pv=.9*H; r.jt=.5*H; float sw=sin(an.x)*an.y, id=fract(dye.r*91.7+dye.b*23.), rest=1.-min(1.,an.y*2.);
 if(lb>.5&&lb<2.5){ float q=lb<1.5?1.:-1.; r.a=-sw*.52*q; r.b=.08*an.y+max(0.,cos(an.x)*q)*.95*an.y; r.a-=.12*r.b; if(q>0.) r.b+=rest*step(.5,id)*.16; r.a-=q>0.?rest*step(.5,id)*.1:0.; }
 else if(lb>4.5&&lb<6.5) r.a=(lb<5.5?-sw:sw)*.2;
 else if(lb>2.5&&lb<4.5){ r.pv=1.37*H; r.jt=1.09*H; bool L=lb<3.5; float q=L?1.:-1.; r.a=sw*.44*q+.04; r.b=-.2-.3*an.y-max(0.,-sw*q)*.35;
  if(an.z>.5&&an.z<1.5){ r.a=-.42+sw*.03; r.b=-1.0; } else if(an.z>2.5){ r.a*=.15; r.b=-.06; } else if(an.z>1.5&&!L){ r.a=-2.35; r.b=-.45+sin(an.x*1.4)*.3; }
  else if(rest>.5&&(L||id>.93)&&id>.55){ r.a=-.28; r.b=-1.45+sin(an.x*.4)*.05; } }
 r.turn=mat3(1.); if(lb>6.5&&lb<7.5) r.turn=ry((sin(an.x*.31+id*6.)*.32+sin(an.x*.13)*.2)*rest)*rx(.05+sin(an.x*.5)*.04*rest-(an.z>.5&&an.z<1.5?-.12:0.));
 else if(lb>.5&&lb<6.5) r.turn=rx(r.a+(position.y<r.jt?r.b:0.));
 return r; }
vec3 pose(vec3 p, Rig r, float l, vec3 an){
 if(r.kind>7.5){ float d=max(0.,1.-p.y/(.9*H)); p.z+=sin(an.x)*.05*an.y*d*sign(p.x)*smoothstep(0.,.1,abs(p.x)); p.x+=sin(an.x*.5)*.006*d; }
 else if(r.kind>6.5){ p.y-=1.5*H; p=r.turn*p; p.y+=1.5*H; }
 else if(r.kind>.5){ if(r.kind<4.5){ float w=smoothstep(r.jt+.035,r.jt-.035,p.y); float z=r.kind<2.5?-.02:-.004; p.y-=r.jt; p.z-=z; p=rx(r.b*w)*p; p.y+=r.jt; p.z+=z; } p.y-=r.pv; p=rx(r.a)*p; p.y+=r.pv; }
 p.y+=abs(cos(an.x))*.03*an.y; if(p.y>.9*H) p.z+=.02*an.y; return p; }`;
/** كل الناس عبر InstancedMesh واحد لكل هيئة، والمشي في الـ shader. */
export class Crowd {
  group = new THREE.Group();
  people: Person[] = [];
  private meshes = new Map<Look, { mesh: THREE.InstancedMesh; anim: THREE.InstancedBufferAttribute; dye: THREE.InstancedBufferAttribute }>();
  /** نسخ خفيفة بلا ظل لمن هم أبعد من بضعة عشر مترًا */ private lows = new Map<Look, { mesh: THREE.InstancedMesh; anim: THREE.InstancedBufferAttribute; dye: THREE.InstancedBufferAttribute }>();
  private vest: THREE.InstancedMesh;
  private boxes: THREE.InstancedMesh; /** جالونا ماء في اليدين */ private cans: THREE.InstancedMesh;
  constructor(vestColor: number, vestLabel: THREE.Texture, boxGeo: THREE.BufferGeometry, cap = 40, shadows = true) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; varying vec4 vK; ${RIG}`)
        .replace('#include <color_vertex>', `#include <color_vertex>
{ float kd=floor(code(limb)/10.+.01), h1=fract(iDye.r*37.7+iDye.g*11.3), h2=fract(iDye.b*53.1+iDye.r*7.9), h3=fract(iDye.g*71.7+iDye.b*3.1); vP=position/H; vK=vec4(kd,h1,h2,h3); vec3 dy=iDye;
if(kd>.5&&kd<1.5||kd>5.5&&kd<7.5) vColor.rgb*=dy;
else if(kd>1.5&&kd<2.5) vColor.rgb*=mix(iDye.gbr,vec3(.72,.62,.5),.35+.6*h1)*1.1;
else if(kd>2.5&&kd<3.5) vColor.rgb*=mix(vec3(.74,.7,.68),vec3(1.2,1.2,1.22),h2);
else if(kd>3.5&&kd<4.5) vColor.rgb*=h1<.35?vec3(.052,.075,.13):h1<.6?vec3(.05,.05,.055):h1<.8?vec3(.2,.16,.105):vec3(.13,.13,.12);
else if(kd>4.5&&kd<5.5) vColor.rgb*=mix(vec3(.75),vec3(1.7,1.35,1.1),h3*h3);
else if(kd>8.5) vColor.rgb*=h1<.5?vec3(.085,.07,.058):vec3(.055,.062,.075); }`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nRig rg=rig(limb,iAnim,iDye); objectNormal=rg.turn*objectNormal;')
        .replace('#include <begin_vertex>', 'vec3 transformed=pose(position,rg,limb,iAnim);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec4 vK;').replace('#include <color_fragment>', `#include <color_fragment>
{ float ax=abs(vP.x), f=step(0.,vP.z), px=fwidth(vP.y)+.0005;
#define LN(d,w) (1.-smoothstep(w,w+px,abs(d)))
if(vK.x>5.5&&vK.x<6.5){ // قميص: سادة أو مقلّم أو مربعات
  if(vK.z<.3){ float t=smoothstep(.3,.4,abs(fract(vP.y*13.)-.5)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.58,.5),t*.55*smoothstep(.05,.0,px)); }
  else if(vK.z<.6){ vec2 g=smoothstep(.28,.36,abs(fract(vP.xy*vec2(17.,17.))-.5)); diffuseColor.rgb*=mix(1.,1.-.32*(g.x+g.y)+.1,smoothstep(.04,.0,px)); }
  if(vK.z>=.3&&ax<.1) diffuseColor.rgb*=1.-f*step(vP.y,1.44)*.45*LN(vP.x-.012,.0016); }
else if(vK.x>6.5&&vK.x<7.5){ // تطريز الثوب على الصدر والحاشية
  float p=0.; vec2 q=vP.xy*vec2(1.,1.); if(f>.5&&ax<.062&&vP.y>1.12&&vP.y<1.4) p=1.; if(vP.y>.1&&vP.y<.17) { p=1.; q.x=atan(vP.x,vP.z)*.2; }
  if(p>.5&&vK.w>.35){ vec2 c=abs(fract(q*42.)-.5); float m=step(c.x+c.y,.38); vec3 th=fract(floor(q.y*42.)*.5)>.25?vec3(.42,.025,.045):vec3(.5,.26,.05); diffuseColor.rgb=mix(diffuseColor.rgb*.9,th,m*smoothstep(.03,.004,px)+.45*(1.-smoothstep(.03,.004,px))); } }
else if(vK.x>7.5&&vK.x<8.5){ // سترة: شريطان عاكسان وحمالتان وسحّاب
  float b=step(abs(vP.y-.99),.022)+step(abs(vP.y-1.13),.022)+step(abs(ax-.108),.017)*step(1.15,vP.y)*step(vP.y,1.4); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.73,.7),min(b,1.)); float e=step(abs(abs(vP.y-.99)-.028),.006)+step(abs(abs(vP.y-1.13)-.028),.006); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.55,.06),min(e,1.)*(1.-min(b,1.)));
  diffuseColor.rgb*=1.-f*.6*LN(vP.x,.003); }
else if(vK.x>8.5){ float o=(vP.y>1.02?(vP.y-1.02)*.2:0.)+.006; if(f>.5&&ax<o&&vP.y>.98) diffuseColor.rgb=vec3(.62,.58,.5)*.9; diffuseColor.rgb*=1.-f*.4*LN(ax-o-.028,.002)*step(1.08,vP.y); }
}`);
    };
    weather(mat, { photo: 'concrete', size: 0.55, amount: 0.38, bump: 0.004, dust: 0.12, local: true }); translucent(mat, 0.22, 'vec3(1.2, .8, .62)');
    const depth = new THREE.MeshDepthMaterial(); depth.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${RIG}`).replace('#include <begin_vertex>', 'Rig rg=rig(limb,iAnim,iDye); vec3 transformed=pose(position,rg,limb,iAnim);'); };
    for (const look of LOOKS) {
      const full = figure(look, vestColor), n = look === 'abuAbed' || look === 'umKhalil' ? 1 : look.startsWith('crew') ? 6 : cap;
      for (const [g, bag] of [[full, this.meshes], ...(n === cap ? [[coarse(full, 0.08), this.lows]] : [])] as [THREE.BufferGeometry, typeof this.meshes][]) {
      const near = bag === this.meshes, ls = near && shadows ? lightShadow(g, coarse(full, 0.08)) : null, geo = ls?.geometry ?? g, mesh = new THREE.InstancedMesh(geo, mat, n); ls?.bind(mesh); mesh.customDepthMaterial = depth;
      const anim = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), dye = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      geo.setAttribute('iAnim', anim); geo.setAttribute('iDye', dye);
      mesh.castShadow = shadows && bag === this.meshes; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0;
      bag.set(look, { mesh, anim, dye });
      this.group.add(mesh); }
    }
    const vg = new THREE.PlaneGeometry(0.25, 0.111, 8, 1); vg.rotateY(Math.PI); { const q = vg.attributes.position!; for (let i = 0; i < q.count; i++) { const a = q.getX(i) / 0.2; q.setXYZ(i, Math.sin(a) * 0.2, q.getY(i) + 1.25, -0.142 * Math.cos(a)); } vg.computeVertexNormals(); } // اللاصق يلتف مع الظهر
    this.vest = new THREE.InstancedMesh(vg, new THREE.MeshStandardMaterial({ map: vestLabel, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), 14);
    this.boxes = new THREE.InstancedMesh(boxGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 24);
    { const k = new Kit(); for (const [x, c] of [[0.27, 0xd9b03a], [-0.27, 0x2f6d9c]] as const) k.rbox(0.15, 0.3, 0.24, 0.035, c, { p: [x, 0.58, 0.02] }).cyl(0.02, 0.025, 0.05, 0x33312d, { p: [x, 0.745, 0.08] }, 5).box(0.025, 0.025, 0.13, c, { p: [x, 0.76, -0.02] }); this.cans = new THREE.InstancedMesh(k.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), 16); this.cans.castShadow = shadows; }
    for (const m of [this.vest, this.boxes, this.cans]) { m.frustumCulled = false; m.count = 0; this.group.add(m); }
    this.boxes.castShadow = shadows;
  }
  add(r: Rng, look: Look, x: number, z: number, h = 0): Person {
    const robe = ['woman', 'elder', 'elderW', 'umKhalil'].includes(look);
    const p: Person = { look, x, y: 0, z, h, tilt: 0, scale: 0.95 + r() * 0.1, dye: new THREE.Color(look === 'elder' ? pick(r, [0xd8d2c4, 0xb9ae9a, 0x8c8474]) : pick(r, robe ? ROBES : DYES)), phase: r() * 6, stride: 0, pose: 0, visible: true };
    this.people.push(p);
    return p;
  }
  remove(p: Person) { const i = this.people.indexOf(p); if (i >= 0) this.people.splice(i, 1); }
  update(dt: number, cx: number, cz: number, range: number, view: { x: number; z: number; dx: number; dz: number; /** المرايا تحتاج القريبين من الخلف */ all?: boolean } | null = null) {
    const n = new Map<Look, number>(), nl = new Map<Look, number>(); let v = 0, b = 0, c = 0;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), t = new THREE.Vector3();
    for (const p of this.people) {
      p.phase += dt * (p.stride > 0 ? 7.5 : p.pose === 2 ? 5 : 1.2);
      if (!p.visible || Math.hypot(p.x - cx, p.z - cz) > range) continue;
      if (view && (p.x - view.x) * view.dx + (p.z - view.z) * view.dz < (view.all ? -30 : -9)) continue; // خلف الكاميرا
      const eye = view ? Math.hypot(p.x - view.x, p.z - view.z) : 0;
      const far = eye > 12 && this.lows.has(p.look), slot = (far ? this.lows : this.meshes).get(p.look)!, cnt = far ? nl : n, i = cnt.get(p.look) ?? 0;
      if (i >= slot.mesh.instanceMatrix.count) continue;
      cnt.set(p.look, i + 1);
      m.compose(t.set(p.x, p.y, p.z), q.setFromEuler(e.set(0, p.h, p.tilt, 'YXZ')), s.setScalar(p.scale));
      slot.mesh.setMatrixAt(i, m);
      slot.anim.setXYZ(i, p.phase, p.stride, p.pose);
      slot.dye.setXYZ(i, p.dye.r, p.dye.g, p.dye.b);
      if ((p.look.startsWith('crew') || p.look === 'abuAbed') && v < 14) {
        const k = p.look === 'abuAbed' ? 1.2 : 1; this.vest.setMatrixAt(v++, new THREE.Matrix4().copy(m).scale(new THREE.Vector3(k, 1, k)));
      }
      if (p.pose === 3 && !far && c < 16) this.cans.setMatrixAt(c++, p.look === 'boy' || p.look === 'girl' ? new THREE.Matrix4().copy(m).scale(new THREE.Vector3(0.8, 0.72, 0.8)) : m);
      if (p.pose === 1 && b < 24) this.boxes.setMatrixAt(b++, new THREE.Matrix4().copy(m).multiply(new THREE.Matrix4().makeTranslation(...([0, 1.02, 0.52] as Vec3)).scale(new THREE.Vector3(0.62, 0.62, 0.62))));
    }
    for (const [bag, cnt] of [[this.meshes, n], [this.lows, nl]] as const) for (const [look, o] of bag) { o.mesh.count = cnt.get(look) ?? 0; o.mesh.visible = o.mesh.count > 0; o.mesh.instanceMatrix.needsUpdate = o.anim.needsUpdate = o.dye.needsUpdate = true; }
    this.vest.count = v; this.boxes.count = b; this.cans.count = c; this.cans.visible = c > 0; this.cans.instanceMatrix.needsUpdate = true; this.vest.visible = v > 0; this.boxes.visible = b > 0; this.vest.instanceMatrix.needsUpdate = this.boxes.instanceMatrix.needsUpdate = true;
  }
}
