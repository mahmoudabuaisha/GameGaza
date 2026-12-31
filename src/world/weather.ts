import * as THREE from 'three';
import { rng } from '../core/math';
import type { P } from './roads';

/** مطر حول الكاميرا: خيوط تنزل في صندوق يلتف مع الحركة، وكل الحساب على كرت الشاشة. */
export function makeRain(n: number) {
  const r = rng(5), p: number[] = [], e: number[] = [];
  for (let i = 0; i < n; i++) { const x = r() * 36, y = r() * 16, z = r() * 36; p.push(x, y, z, x, y, z); e.push(0, 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('end', new THREE.Float32BufferAttribute(e, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3() } },
    vertexShader: `attribute float end; uniform float t; uniform vec3 eye; varying float a; void main(){ vec3 q=position; q.y-=t*17.; q.x+=t*2.2;
q=mod(q-eye+vec3(18.,6.,18.),vec3(36.,16.,36.))-vec3(18.,6.,18.)+eye; q.y+=end*.62; q.x-=end*.08; a=(1.-end*.8)*smoothstep(18.,9.,length(q.xz-eye.xz))*smoothstep(.6,2.5,length(q-eye)); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
    fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(.86,.91,.95,a*.5); }',
  });
  const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 8; return l;
}
/** ذرّات غبار معلّقة في الهواء حول الكاميرا، تلمع باتجاه الشمس. */
export function makeMotes(color: number, alpha: number) {
  const r = rng(9), p: number[] = []; for (let i = 0; i < 260; i++) p.push(r() * 26, r() * 7, r() * 26);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3() }, color: { value: new THREE.Color(color) }, alpha: { value: alpha } },
    vertexShader: `uniform float t; uniform vec3 eye; varying float a; void main(){ vec3 q=position; q.x+=t*.7+sin(t*.6+position.z)*.5; q.z+=t*.25; q.y+=sin(t*.5+position.x*2.)*.4;
q=mod(q-eye+vec3(13.,2.,13.),vec3(26.,7.,26.))-vec3(13.,2.,13.)+eye; vec4 v=viewMatrix*vec4(q,1.); float d=-v.z; a=smoothstep(1.2,3.,d)*smoothstep(13.,7.,d)*step(.15,q.y); gl_Position=projectionMatrix*v; gl_PointSize=clamp(projectionMatrix[1][1]*9./max(d,.5),1.,7.); }`,
    fragmentShader: `varying float a; uniform vec3 color; uniform float alpha; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(color,a*alpha*smoothstep(.5,.05,d));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
  });
  const l = new THREE.Points(g, m); l.frustumCulled = false; l.renderOrder = 7; return l;
}
/** ضوء الكشاف وهو يمر بالغبار والمطر: مخروط يتلاشى مع البعد. */
export function makeShaft() {
  const g = new THREE.CylinderGeometry(0.32, 3.1, 15, 28, 1, true); g.translate(0, -7.5, 0); g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n,v; varying float l; void main(){ l=position.z/15.; n=normalMatrix*normal; vec4 p=modelViewMatrix*vec4(position,1.); v=p.xyz; gl_Position=projectionMatrix*p; }',
    fragmentShader: 'varying vec3 n,v; varying float l; void main(){ float f=abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(vec3(1.,.88,.68)*pow(1.-l,1.8)*smoothstep(0.,.08,l)*f*f*.16,1.); }' });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 9; return o;
}
/** البحر: شريط من خط الساحل الحقيقي نحو الغرب، بموج خفيف ورغوة عند الحافة. */
export function makeSea(coast: P[], sun: THREE.Vector3, sky: number, low: number, night: boolean) {
  // نمدّ الطرفين حتى لا ينقطع الماء عند حافة الخريطة
  const ext = (a: P, b: P, d: number): P => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + ((a[0] - b[0]) / l) * d, a[1] + ((a[1] - b[1]) / l) * d]; };
  const c = [ext(coast[0]!, coast[Math.min(6, coast.length - 1)]!, 900), ...coast, ext(coast[coast.length - 1]!, coast[Math.max(0, coast.length - 7)]!, 900)];
  const a = c[0]!, b = c[c.length - 1]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; // يسار الاتجاه نحو الشمال = الغرب
  const pos: number[] = [], off: number[] = [], rows = [-5, 3, 14, 60, 900];
  for (let i = 1; i < c.length; i++) for (let k = 1; k < rows.length; k++) {
    const q = (p: P, d: number) => { pos.push(p[0] + n[0] * d, 0, p[1] + n[1] * d); off.push(d); }, A = c[i - 1]!, B = c[i]!, d0 = rows[k - 1]!, d1 = rows[k]!;
    q(A, d0); q(B, d0); q(B, d1); q(A, d0); q(B, d1); q(A, d1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('off', new THREE.Float32BufferAttribute(off, 1));
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -40,
    uniforms: { t: { value: 0 }, sun: { value: sun }, sky: { value: new THREE.Color(sky) }, haze: { value: new THREE.Color(low) }, dim: { value: night ? 0.2 : 1 } },
    vertexShader: 'attribute float off; varying float d; varying vec3 w; void main(){ d=off; w=position; w.y=.05; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying float d; varying vec3 w; uniform float t,dim; uniform vec3 sun,sky,haze;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ vec2 p=w.xz; float a=n(p*.35+t*.4)+.5*n(p*.9-t*.6), b=n(p*.35+vec2(7.,3.)+t*.35)+.5*n(p*1.1+t*.5); vec3 N=normalize(vec3((a-.75)*.5,1.,(b-.75)*.5));
 vec3 V=normalize(cameraPosition-w); float f=pow(1.-max(dot(N,V),0.),4.); float e=d+sin(t*.55+n(p*.05)*6.)*2.6+(n(p*.22)-.5)*5.;
 vec3 deep=mix(vec3(.10,.47,.50),vec3(.04,.24,.36),smoothstep(5.,70.,d))*dim; vec3 c=mix(deep,mix(haze,sky,.45),.12+f*.75);
 c+=vec3(1.,.86,.62)*pow(max(dot(reflect(-sun,N),V),0.),70.)*(.35+dim*.9);
 float foam=smoothstep(1.7,.2,abs(e-1.))*.9+smoothstep(.9,.0,abs(fract((e-t*1.6)/13.)*13.-6.))*smoothstep(46.,6.,d)*smoothstep(2.,8.,d)*n(p*.6+t*.2)*.75; c=mix(c,vec3(.95,.97,.95)*mix(.42,1.,dim),clamp(foam,0.,1.));
 float fog=1.-exp(-pow(length(cameraPosition-w)*.0042,2.)); gl_FragColor=vec4(mix(c,haze,fog),smoothstep(-.6,1.2,e));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
  });
  const s = new THREE.Mesh(g, m); s.frustumCulled = false; s.renderOrder = -4; return s;
}
