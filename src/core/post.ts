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

/** زمن مشترك للهواء. */
export const breezeT = { value: 0 };
/** هواء البحر: أوراق وقماش تتمايل، وتزيد الحركة مع الارتفاع عن الأرض. طور كل قطعة من موضعها. */
export function breeze<T extends THREE.Material>(m: T, amount: number, from = 0): T {
  const base = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { base.call(m, s, r); s.uniforms.breezeT = breezeT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float breezeT;').replace('#include <project_vertex>', `
 { vec3 bw = transformed;
#ifdef USE_BATCHING
 bw = (batchingMatrix * vec4(transformed, 1.)).xyz;
#endif
 float bk = max(0., transformed.y - ${from.toFixed(2)}) * ${amount.toFixed(4)}, bp = breezeT + bw.x * .21 + bw.z * .17, gust = .6 + .4 * sin(breezeT * .37 + bw.x * .02);
 transformed.x += bk * gust * (sin(bp * 1.7) + .35 * sin(bp * 5.3 + transformed.z * 4.)); transformed.z += bk * gust * .6 * cos(bp * 1.3 + transformed.x * 3.); transformed.y += bk * .25 * sin(bp * 4.1 + transformed.x * 5.); }
 #include <project_vertex>`); };
  m.customProgramCacheKey = () => `${key}breeze${amount},${from}`; return m;
}

const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const COMMON = `varying vec2 u; uniform sampler2D depth; uniform mat4 invP; uniform float time;
vec3 viewAt(vec2 q){ vec4 p = invP * vec4(q * 2. - 1., texture2D(depth, q).x * 2. - 1., 1.); return p.xyz / p.w; }
float dither(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;
/** نصف دقة: ر = احتجاب الضوء في الزوايا، خ = أشعة الشمس، ز = العمق للتنعيم. */
const HALF = `${COMMON.replace('vec2 u;', 'vec2 vUv;')} uniform vec2 px; uniform vec3 sunUv, sunV; uniform mat4 P; uniform float rays, contact;
void main(){ vec2 u = vUv + px * .5; float z0 = texture2D(depth, u).x, n = dither(gl_FragCoord.xy); vec3 p = viewAt(u); float ao = 1., far = -p.z, touch = 0.;
 if (z0 < 1. && far < 70.) {
  vec3 l = p - viewAt(u - vec2(px.x, 0.)), r = viewAt(u + vec2(px.x, 0.)) - p, b = p - viewAt(u - vec2(0., px.y)), t = viewAt(u + vec2(0., px.y)) - p;
  vec3 nrm = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t)); float R = 1.1, sum = 0., s = min(R * P[1][1] * .5 / far, .16);
  for (int i = 0; i < 10; i++) { float k = (float(i) + n) / 10., a = (float(i) + n) * 2.399963; vec2 q = u + vec2(cos(a) * P[0][0] / P[1][1], sin(a)) * k * s; vec3 v = viewAt(q) - p; float d = dot(v, v); sum += max(0., dot(v, nrm) - .02 - far * .002) / (d + .06) * step(d, R * R * 2.); }
  ao = mix(clamp(1. - sum * .16, .3, 1.), 1., smoothstep(35., 70., far));
  if (contact > 0. && far < 32. && dot(nrm, sunV) > .05) { float len = .34 + far * .012; for (int i = 0; i < 9; i++) { vec3 q = p + nrm * (.012 + far * .0012) + sunV * len * (float(i) + n) / 9.; vec4 h = P * vec4(q, 1.); vec2 s2 = h.xy / h.w * .5 + .5; float dz = viewAt(s2).z - q.z; if (dz > .012 + far * .002 && dz < .22 + far * .01) { touch = 1. - float(i) / 11.; break; } } touch *= contact * smoothstep(32., 20., far); } }
 float ray = 0.;
 if (rays > 0.) { vec2 st = (sunUv.xy - u) / 22., q = u + st * n; float w = 1.; for (int i = 0; i < 22; i++) { if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) ray += step(1., texture2D(depth, q).x) * w; else ray += .5 * w * step(.0, q.y); w *= .955; q += st; }
  vec2 o = (sunUv.xy - u) * vec2(P[1][1] / P[0][0], 1.); ray = ray / 14.4 * exp(-dot(o, o) * 2.2) * rays; }
 gl_FragColor = vec4(ao, ray, min(far, 400.), touch); }`;
/** ربع دقة: الساطع وحده في الألوان، ولوغاريتم السطوع في الشفافية. سلسلة الـ mipmaps منها تعطي التوهّج ومتوسط الصورة. */
const GLARE = `varying vec2 u; uniform sampler2D map; uniform vec2 px;
void main(){ vec3 c = vec3(0.); float l = 0.; for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i - (i / 2) * 2) - .5, float(i / 2) - .5) * px * 2.; vec3 s = min(texture2D(map, u + o).rgb, vec3(12.)); float b = max(s.r, max(s.g, s.b)); c += s * smoothstep(.95, 2.4, b) / (1. + b * .12); l += log(max(b, .004)); } gl_FragColor = vec4(c * .25, l * .25); }`;
/** بكسل واحد: متوسط سريع وبطيء للسطوع. الفرق بينهما هو تكيّف العين. */
const EYE = `varying vec2 u; uniform sampler2D glare, last; uniform float dt, cut; void main(){ float now = textureLod(glare, vec2(.5, .4), 12.).a; vec2 p = texture2D(last, vec2(.5)).rg; gl_FragColor = vec4(cut > .5 ? vec2(now) : vec2(mix(p.x, now, 1. - exp(-dt * 1.6)), mix(p.y, now, 1. - exp(-dt * .09))), 0., 1.); }`;
const FINAL = `${COMMON} uniform sampler2D map, half_, glare, eye; uniform float bloom, focus, soft, clouds; uniform vec2 hpx; uniform mat4 P, V, invV, prev, boxA, boxB; uniform vec3 sunColor, extA, extB; uniform float blur, wet;
float ch(vec2 p){ p = mod(p, 211.); return fract(sin(dot(p, vec2(127.1, 311.7))) * 4375.85); }
float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ch(i), ch(i + vec2(1., 0.)), f.x), mix(ch(i + vec2(0., 1.)), ch(i + 1.), f.x), f.y); }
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

 if (soft > 0.) { float coc = soft * clamp((-p.z - focus) / (focus * 1.6), 0., 1.); if (coc > .04) { vec3 sum = col; float k = 1.; for (int i = 0; i < 14; i++) { float r = sqrt((float(i) + .5) / 14.) * coc * .011, t = (float(i) + n) * 2.399963; vec2 s = u + vec2(cos(t) * P[0][0] / P[1][1], sin(t)) * r; float zs = -viewAt(s).z, w1 = smoothstep(focus * .95, focus * 1.25, zs); sum += min(texture2D(map, s).rgb, vec3(6.)) * w1; k += w1; } col = sum / k; } }
 if (clouds > 0. && z0 < 1.) { vec2 q = w.xz * .011 + time * vec2(.035, .012); float cl = smoothstep(.46, .74, cn(q) * .62 + cn(q * 2.3 + 7.) * .38); col *= 1. - cl * clouds * smoothstep(260., 120., -p.z); }
 vec4 a = vec4(0.); float ws = 0.; for (int i = 0; i < 9; i++) { vec2 o = vec2(float(i - (i / 3) * 3) - 1., float(i / 3) - 1.) * hpx * 1.4; vec4 h = texture2D(half_, u + o); float k = 1. / (.02 + abs(h.z - min(-p.z, 400.)) / max(1., -p.z * .06)); a += h * k; ws += k; } a /= ws;
 col *= mix(1., a.x, 1. - smoothstep(.9, 3., dot(col, vec3(.33))) * .6); col *= 1. - a.w * .5; col += sunColor * a.y;
 if (bloom > 0.) { vec3 b = vec3(0.); float bw = .34; for (int i = 1; i < 6; i++) { float lod = float(i); vec2 e = exp2(lod) * hpx * 1.1; vec3 t = textureLod(glare, u + e * vec2(.5, .2), lod).rgb + textureLod(glare, u + e * vec2(-.2, .5), lod).rgb + textureLod(glare, u + e * vec2(-.5, -.2), lod).rgb + textureLod(glare, u + e * vec2(.2, -.5), lod).rgb; b += t * .25 * bw; bw *= .92; } col += b * bloom;
  vec2 e2 = texture2D(eye, vec2(.5)).rg; col *= clamp(exp((e2.y - e2.x) * .42), .78, 1.32); }
 vec2 g = u - .5; col *= 1. - dot(g, g) * .42; gl_FragColor = vec4(col, 1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb += (n - .5) / 90.; }`;

export interface Shot { sun: THREE.Vector3; sunColor: THREE.Color; rays: number; blur: number; wet: number; /** تركيز على مسافة بالمتر وقوة الضبابية خلفها */ focus: number; soft: number; clouds: number; contact: number; truck: THREE.Object3D; trailer: THREE.Object3D; front: number; back: number }
/** إخراج الصورة على الأجهزة القوية: احتجاب، أشعة، انعكاس، ضبابية حركة، ثم التدريج. */
export class Post {
  private rt: THREE.WebGLRenderTarget; private half: THREE.WebGLRenderTarget; private glare: THREE.WebGLRenderTarget; private eyes: THREE.WebGLRenderTarget[]; private g: THREE.ShaderMaterial; private e: THREE.ShaderMaterial; private flip = 0; private a: THREE.ShaderMaterial; private b: THREE.ShaderMaterial;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private cam = new THREE.Camera(); private prev = new THREE.Matrix4(); private fresh = 0;
  static supported(r: THREE.WebGLRenderer) { return r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'); }
  constructor(private r: THREE.WebGLRenderer) {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.half = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.glare = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.eyes = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    this.g = pass(GLARE, { map: { value: this.rt.texture }, px: { value: new THREE.Vector2() } }); this.e = pass(EYE, { glare: { value: this.glare.texture }, last: { value: null }, dt: { value: 0 }, cut: { value: 1 } });
    const M = () => ({ value: new THREE.Matrix4() }), V3 = () => ({ value: new THREE.Vector3() }), share = { depth: { value: this.rt.depthTexture }, invP: M(), P: M(), time: { value: 0 } };
    this.a = new THREE.ShaderMaterial({ vertexShader: VS.replaceAll('u;', 'vUv;').replace('u = uv', 'vUv = uv'), fragmentShader: HALF, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { ...share, px: { value: new THREE.Vector2() }, sunUv: V3(), sunV: V3(), contact: { value: 0 }, rays: { value: 0 } } });
    this.b = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FINAL, depthTest: false, depthWrite: false, uniforms: { ...share, map: { value: this.rt.texture }, half_: { value: this.half.texture }, hpx: { value: new THREE.Vector2() }, V: M(), invV: M(), prev: M(), boxA: M(), boxB: M(), extA: V3(), extB: V3(), sunColor: { value: new THREE.Color() }, blur: { value: 0 }, wet: { value: 0 }, glare: { value: this.glare.texture }, eye: { value: null }, bloom: { value: 0.55 }, focus: { value: 10 }, soft: { value: 0 }, clouds: { value: 0 } } });
    this.quad.frustumCulled = false;
  }
  size(w: number, h: number) { this.rt.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.half.setSize(a, b); this.glare.setSize(Math.max(8, Math.ceil(w / 4)), Math.max(8, Math.ceil(h / 4))); (this.g.uniforms.px!.value as THREE.Vector2).set(1 / w, 1 / h); (this.a.uniforms.px!.value as THREE.Vector2).set(1 / w, 1 / h); (this.b.uniforms.hpx!.value as THREE.Vector2).set(1 / a, 1 / b); this.fresh = 0; }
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
    (B.extA!.value as THREE.Vector3).set(s.back - 0.6, s.front + 0.5, 0); (B.extB!.value as THREE.Vector3).set(-6.4, 0.8, 0); (B.sunColor!.value as THREE.Color).copy(s.sunColor); B.wet!.value = s.wet; B.focus!.value = s.focus; B.soft!.value = s.soft; B.clouds!.value = s.clouds; A.contact!.value = s.contact; (A.sunV!.value as THREE.Vector3).copy(s.sun).transformDirection(cam.matrixWorldInverse);
    B.blur!.value = this.fresh++ > 1 && dt > 0.004 ? s.blur * Math.min(1, 1 / 60 / dt) : 0; this.prev.copy(vp);
    this.quad.material = this.a; r.setRenderTarget(this.half); r.render(this.quad, this.cam); this.quad.material = this.g; r.setRenderTarget(this.glare); r.render(this.quad, this.cam);
    const E = this.e.uniforms, to = this.eyes[(this.flip ^= 1)]!; E.last!.value = this.eyes[this.flip ^ 1]!.texture; E.dt!.value = Math.min(dt, 0.1); E.cut!.value = this.fresh < 3 ? 1 : 0; this.quad.material = this.e; r.setRenderTarget(to); r.render(this.quad, this.cam); B.eye!.value = to.texture;
    this.quad.material = this.b; r.setRenderTarget(null); r.render(this.quad, this.cam);
  }
  dispose() { this.rt.depthTexture?.dispose(); this.rt.dispose(); this.half.dispose(); this.glare.dispose(); for (const q of this.eyes) q.dispose(); this.g.dispose(); this.e.dispose(); this.a.dispose(); this.b.dispose(); this.quad.geometry.dispose(); }
}
