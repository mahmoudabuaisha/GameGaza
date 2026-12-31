import * as THREE from 'three';

/** تدريج الألوان داخل دالة العرض نفسها: ظلال مائلة للزرقة، وضوء دافئ، وتباين خفيف. يعمل على كل الأجهزة بلا تمريرة إضافية. */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
 vec3 c = ACESFilmicToneMapping( color ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = mix( vec3( l ), c, 1.1 );
 c *= mix( vec3( .93, 1., 1.06 ), vec3( 1.03, 1., .955 ), smoothstep( .04, .65, l ) ); return saturate( mix( c, c * c * ( 3. - 2. * c ), .2 ) ); }`);

/** سطح يعكس المشهد: يكتب مقدار انعكاسه في قناة الشفافية، فتقرؤه تمريرة الإخراج. */
export function mirror<T extends THREE.Material>(m: T, k: number, mask = '1.'): T {
  m.userData.mirror = k;
  if (!m.transparent) { const base = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { base.call(m, s, r); s.uniforms.mirrorOn = on; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float mirrorOn;').replace('#include <opaque_fragment>', `#include <opaque_fragment>\n gl_FragColor.a = 1. - ${k.toFixed(3)} * mirrorOn * ${mask};`); }; const key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `${key}mirror${k}${mask}`; }
  return m;
}
const on = { value: 0 };
/** قماش أو ورق شجر أو جلد: ينفذ منه ضوء الشمس حين تكون خلفه. */
export function translucent<T extends THREE.MeshStandardMaterial>(m: T, k: number, tint = 'vec3(1.)'): T {
  const base = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { base.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
 { vec3 sl = directionalLights[0].direction; float through = pow(max(dot(normalize(vViewPosition), -sl), 0.), 4.), wrap = max(0., .45 - abs(dot(normal, sl) - .05)) * .9;
 reflectedLight.directDiffuse += diffuseColor.rgb * ${tint} * directionalLights[0].color * RECIPROCAL_PI * ${k.toFixed(3)} * (through + wrap); }
#endif`); };
  m.customProgramCacheKey = () => `${key}sss${k}${tint}`; return m;
}

const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const COMMON = `varying vec2 u; uniform sampler2D depth; uniform mat4 invP; uniform float time;
vec3 viewAt(vec2 q){ vec4 p = invP * vec4(q * 2. - 1., texture2D(depth, q).x * 2. - 1., 1.); return p.xyz / p.w; }
float dither(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;
/** نصف دقة: ر = احتجاب الضوء في الزوايا، خ = أشعة الشمس، ز = العمق للتنعيم. */
const HALF = `${COMMON.replace('vec2 u;', 'vec2 vUv;')} uniform vec2 px; uniform vec3 sunUv; uniform mat4 P; uniform float rays;
void main(){ vec2 u = vUv + px * .5; float z0 = texture2D(depth, u).x, n = dither(gl_FragCoord.xy); vec3 p = viewAt(u); float ao = 1., far = -p.z;
 if (z0 < 1. && far < 70.) {
  vec3 l = p - viewAt(u - vec2(px.x, 0.)), r = viewAt(u + vec2(px.x, 0.)) - p, b = p - viewAt(u - vec2(0., px.y)), t = viewAt(u + vec2(0., px.y)) - p;
  vec3 nrm = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t)); float R = 1.1, sum = 0., s = min(R * P[1][1] * .5 / far, .16);
  for (int i = 0; i < 10; i++) { float k = (float(i) + n) / 10., a = (float(i) + n) * 2.399963; vec2 q = u + vec2(cos(a) * P[0][0] / P[1][1], sin(a)) * k * s; vec3 v = viewAt(q) - p; float d = dot(v, v); sum += max(0., dot(v, nrm) - .02 - far * .002) / (d + .06) * step(d, R * R * 2.); }
  ao = mix(clamp(1. - sum * .16, .3, 1.), 1., smoothstep(35., 70., far)); }
 float ray = 0.;
 if (rays > 0.) { vec2 st = (sunUv.xy - u) / 22., q = u + st * n; float w = 1.; for (int i = 0; i < 22; i++) { if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) ray += step(1., texture2D(depth, q).x) * w; else ray += .5 * w * step(.0, q.y); w *= .955; q += st; }
  vec2 o = (sunUv.xy - u) * vec2(P[1][1] / P[0][0], 1.); ray = ray / 14.4 * exp(-dot(o, o) * 2.2) * rays; }
 gl_FragColor = vec4(ao, ray, min(far, 400.), 1.); }`;
const FINAL = `${COMMON} uniform sampler2D map, half_; uniform vec2 hpx; uniform mat4 P, V, invV, prev, boxA, boxB; uniform vec3 sunColor, extA, extB; uniform float blur, wet;
bool rig(vec3 w){ vec3 a = (boxA * vec4(w, 1.)).xyz, b = (boxB * vec4(w, 1.)).xyz; return (abs(a.x) < 1.5 && a.y > .05 && a.y < 3.5 && a.z > extA.x && a.z < extA.y) || (abs(b.x) < 1.6 && b.y > .05 && b.y < 3.5 && b.z > extB.x && b.z < extB.y); }
void main(){
 vec4 c = texture2D(map, u); float z0 = texture2D(depth, u).x; vec3 p = viewAt(u), w = (invV * vec4(p, 1.)).xyz, col = c.rgb; float n = dither(gl_FragCoord.xy + mod(time * 60., 32.) * 5.588);
 if (blur > 0. && z0 < 1. && !rig(w)) { vec4 q = prev * vec4(w, 1.); vec2 v = (u - (q.xy / q.w * .5 + .5)) * blur; float l = length(v); v *= min(1., .022 / max(l, 1e-5));
  if (l > .0006) { float k = 1.; for (int i = 0; i < 5; i++) { vec2 s = u + v * ((float(i) + n) / 5. - .5); vec3 sw = (invV * vec4(viewAt(s), 1.)).xyz; if (!rig(sw)) { col += texture2D(map, s).rgb; k += 1.; } } col /= k; } }
 float m = (1. - c.a) * step(z0, .999999);
 if (m > .04) {
  vec3 up = (V * vec4(normalize(vec3((n - .5) * .05 * wet, 1., (sin(w.x * 2.3 + time * 2.) + sin(w.z * 3.1 - time * 1.7)) * .006)), 0.)).xyz, e = normalize(p), r = reflect(e, up); float F = .1 + .9 * pow(1. - max(dot(-e, up), 0.), 3.), st = .35 + -p.z * .02, hit = 0.; vec3 q = p + r * st * n; vec2 s = u;
  for (int i = 0; i < 22; i++) { q += r * st; st *= 1.19; vec4 h = P * vec4(q, 1.); if (h.w <= 0.) break; s = h.xy / h.w * .5 + .5; if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1.) break; float d = q.z - viewAt(s).z; if (d < 0. && d > -st * 2.2) { hit = 1.; break; } if (i == 21) hit = step(1., texture2D(depth, s).x); }
  if (hit > 0.) { vec2 g = smoothstep(vec2(0.), vec2(.12), s) * smoothstep(vec2(0.), vec2(.12), 1. - s); vec3 rc = min(texture2D(map, s).rgb, vec3(4.)); col = mix(col, rc, m * F * g.x * g.y); } }
 vec4 a = vec4(0.); float ws = 0.; for (int i = 0; i < 9; i++) { vec2 o = vec2(float(i - (i / 3) * 3) - 1., float(i / 3) - 1.) * hpx * 1.4; vec4 h = texture2D(half_, u + o); float k = 1. / (.02 + abs(h.z - min(-p.z, 400.)) / max(1., -p.z * .06)); a += h * k; ws += k; } a /= ws;
 col *= mix(1., a.x, 1. - smoothstep(.9, 3., dot(col, vec3(.33))) * .6); col += sunColor * a.y;
 vec2 g = u - .5; col *= 1. - dot(g, g) * .42; gl_FragColor = vec4(col, 1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb += (n - .5) / 90.; }`;

export interface Shot { sun: THREE.Vector3; sunColor: THREE.Color; rays: number; blur: number; wet: number; truck: THREE.Object3D; trailer: THREE.Object3D; front: number; back: number }
/** إخراج الصورة على الأجهزة القوية: احتجاب، أشعة، انعكاس، ضبابية حركة، ثم التدريج. */
export class Post {
  private rt: THREE.WebGLRenderTarget; private half: THREE.WebGLRenderTarget; private a: THREE.ShaderMaterial; private b: THREE.ShaderMaterial;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private cam = new THREE.Camera(); private prev = new THREE.Matrix4(); private fresh = 0;
  static supported(r: THREE.WebGLRenderer) { return r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'); }
  constructor(private r: THREE.WebGLRenderer) {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.half = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const M = () => ({ value: new THREE.Matrix4() }), V3 = () => ({ value: new THREE.Vector3() }), share = { depth: { value: this.rt.depthTexture }, invP: M(), P: M(), time: { value: 0 } };
    this.a = new THREE.ShaderMaterial({ vertexShader: VS.replaceAll('u;', 'vUv;').replace('u = uv', 'vUv = uv'), fragmentShader: HALF, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { ...share, px: { value: new THREE.Vector2() }, sunUv: V3(), rays: { value: 0 } } });
    this.b = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FINAL, depthTest: false, depthWrite: false, uniforms: { ...share, map: { value: this.rt.texture }, half_: { value: this.half.texture }, hpx: { value: new THREE.Vector2() }, V: M(), invV: M(), prev: M(), boxA: M(), boxB: M(), extA: V3(), extB: V3(), sunColor: { value: new THREE.Color() }, blur: { value: 0 }, wet: { value: 0 } } });
    this.quad.frustumCulled = false;
  }
  size(w: number, h: number) { this.rt.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.half.setSize(a, b); (this.a.uniforms.px!.value as THREE.Vector2).set(1 / w, 1 / h); (this.b.uniforms.hpx!.value as THREE.Vector2).set(1 / a, 1 / b); this.fresh = 0; }
  /** الأسطح العاكسة الشفافة تمسح قناة الشفافية بقدر ما تغطي. */
  static arm(root: THREE.Object3D, active: boolean) {
    on.value = active ? 1 : 0;
    root.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (!m?.userData?.mirror || !m.transparent) return; m.blending = active ? THREE.CustomBlending : THREE.NormalBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; });
  }
  /** يجهّز البرامج على هدف الرسم الصحيح، فلا تتقطع أول ثانية. */
  compile(scene: THREE.Scene, cam: THREE.Camera) { this.r.setRenderTarget(this.rt); this.r.compile(scene, cam); this.r.setRenderTarget(null); }
  /** يرسم المشهد في الذاكرة ويرجع، ليُقرأ عدد المثلثات قبل التمريرات. */
  scene(scene: THREE.Scene, cam: THREE.Camera) { this.r.setRenderTarget(this.rt); this.r.render(scene, cam); }
  finish(cam: THREE.PerspectiveCamera, s: Shot, dt: number) {
    const A = this.a.uniforms, B = this.b.uniforms, r = this.r, vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    A.invP!.value.copy(cam.projectionMatrixInverse); A.P!.value.copy(cam.projectionMatrix); A.time!.value = (A.time!.value + dt) % 600;
    const q = s.sun.clone().multiplyScalar(400).add(cam.position).applyMatrix4(vp), ahead = s.sun.clone().dot(cam.getWorldDirection(new THREE.Vector3()));
    (A.sunUv!.value as THREE.Vector3).set(q.x * 0.5 + 0.5, q.y * 0.5 + 0.5, 0); A.rays!.value = s.rays * THREE.MathUtils.smoothstep(ahead, 0.15, 0.6);
    B.V!.value.copy(cam.matrixWorldInverse); B.invV!.value.copy(cam.matrixWorld); B.prev!.value.copy(this.prev); B.boxA!.value.copy(s.truck.matrixWorld).invert(); B.boxB!.value.copy(s.trailer.matrixWorld).invert();
    (B.extA!.value as THREE.Vector3).set(s.back - 0.6, s.front + 0.5, 0); (B.extB!.value as THREE.Vector3).set(-6.4, 0.8, 0); (B.sunColor!.value as THREE.Color).copy(s.sunColor); B.wet!.value = s.wet;
    B.blur!.value = this.fresh++ > 1 && dt > 0.004 ? s.blur * Math.min(1, 1 / 60 / dt) : 0; this.prev.copy(vp);
    this.quad.material = this.a; r.setRenderTarget(this.half); r.render(this.quad, this.cam); this.quad.material = this.b; r.setRenderTarget(null); r.render(this.quad, this.cam);
  }
  dispose() { this.rt.depthTexture?.dispose(); this.rt.dispose(); this.half.dispose(); this.a.dispose(); this.b.dispose(); this.quad.geometry.dispose(); }
}
