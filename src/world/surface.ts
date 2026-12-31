import * as THREE from 'three';
import { photoTexture } from './photos';

export interface Wear { /** أمتار لكل تكرار */ size?: number; amount?: number; bump?: number; /** غبار يصعد من الأرض */ dust?: number; /** إحداثيات الجسم نفسه، لما يتحرك */ local?: boolean; photo?: string }
/** يضيف لأي خامة تفاصيل مصوّرة بإحداثيات العالم: اتساخ وخشونة لا يتكرران من مبنى لآخر، دون إحداثيات خامة ولا رؤوس إضافية. */
export function weather<T extends THREE.MeshStandardMaterial>(m: T, w: Wear = {}): T {
  const tex = photoTexture(w.photo ?? 'plaster', false); if (!tex) return m;
  const { size = 5, amount = 0.8, bump = 0.02, dust = 0.5, local = false } = w, base = m.onBeforeCompile, f = (n: number) => n.toFixed(4);
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r); s.uniforms.wearMap = { value: tex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vWn;').replace('#include <fog_vertex>', `#include <fog_vertex>
{ vec4 wq = vec4(transformed, 1.); vec3 wn = objectNormal;
#ifdef USE_BATCHING
 wq = batchingMatrix * wq; wn = mat3(batchingMatrix) * wn;
#endif
${local ? '' : `#ifdef USE_INSTANCING
 wq = instanceMatrix * wq; wn = mat3(instanceMatrix) * wn;
#endif
 wq = modelMatrix * wq; wn = mat3(modelMatrix) * wn;`} vWp = wq.xyz; vWn = wn; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp, vWn; uniform sampler2D wearMap;
vec2 wearUv(){ vec3 n = normalize(vWn); vec2 t = length(n.xz) > .001 ? normalize(vec2(-n.z, n.x)) : vec2(1., 0.); return abs(n.y) > .68 ? vWp.xz : vec2(dot(vWp.xz, t), vWp.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
 vec2 wuv = wearUv() / ${f(size)}; float wearFine = texture2D(wearMap, wuv).g, wearWide = texture2D(wearMap, wuv * .2127 + .31).g;
 diffuseColor.rgb *= mix(1., clamp(wearFine * 1.42 - .08, .2, 1.25), ${f(amount)}) * mix(1., .62 + wearWide * .56, ${f(amount * 0.8)});
 { float d = smoothstep(1.5, 0., vWp.y + (wearWide - .7) * 1.6) * ${f(dust)}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.47, .35, .215), d); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * (.72 + wearFine * .36), .1, 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${bump ? `{ float fade = 1. - smoothstep(18., 45., length(vViewPosition)); if (fade > 0.) { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
 vec2 dh = vec2(texture2D(wearMap, wuv + dFdx(wuv)).g - wearFine, texture2D(wearMap, wuv + dFdy(wuv)).g - wearFine) * ${f(bump)} * fade; normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2)); } }` : ''}`);
  };
  m.customProgramCacheKey = () => `wear${size},${amount},${bump},${dust},${local}${base === THREE.Material.prototype.onBeforeCompile ? '' : base.toString().length}`;
  return m;
}
