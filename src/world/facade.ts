import * as THREE from 'three';
import { TILE } from './textures';

/** كسوة الجدار، تُخزَّن لكل رأس مع رقم عشوائي للبلاطة في الكسر. */
export const SKIN = { raw: 0, paint: 1, stone: 2, cast: 3, dado: 4 } as const;
/** فتحات الأطلس بنسبة مئوية من البلاطة: x, y من أعلى, عرض, ارتفاع. والعمق بالمتر. */
const HOLES: Partial<Record<keyof typeof TILE, [number, number, number, number, number]>> = {
  shutter: [27, 24, 46, 46, 0.13], curtain: [27, 22, 46, 48, 0.24], twin: [14, 26, 72, 40, 0.2], door: [20, 20, 60, 80, 0.26],
  shopA: [7, 19, 86, 81, 0.24], shopB: [7, 19, 86, 81, 0.24], shopOpen: [8, 18, 84, 82, 1.7], blockHole: [28, 25, 44, 47, 0.2], patched: [24, 22, 52, 50, 0.07], gate: [29, 24, 42, 76, 0.24], lattice: [32, 12, 36, 82, 0.1],
};
const rects = Array.from({ length: 16 }, (_, i) => { const k = (Object.keys(TILE) as (keyof typeof TILE)[]).find((n) => TILE[n] === i)!, h = HOLES[k]; return { r: new THREE.Vector4(...(h ? [h[0], h[1], h[0] + h[2], h[1] + h[3]].map((v) => v / 100) : [2, 2, 2, 2]) as [number, number, number, number]), d: h?.[4] ?? 0 }; });
/** بلاطات فيها قصارة مكسورة أو طوب: لا تُغطّى بحجر ولا دهان كامل. */
const BARE = [TILE.block, TILE.blockHole, TILE.roof] as number[];

/** يعطي الواجهات عمقًا فعليًا دون رؤوس إضافية: شعاع النظر يُتبع داخل تجويف كل فتحة، ومعه ظل الشمس على جوانبها. ويضيف الحجر والدهان. */
export function facadeSkin(m: THREE.MeshStandardMaterial, sun: THREE.Vector3, deep: boolean, far = false) {
  const base = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.uniforms.fcRect = { value: rects.map((q) => q.r) }; s.uniforms.fcDepth = { value: rects.map((q) => q.d) }; s.uniforms.fcSun = { value: sun };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float skin; varying float vSkin; varying vec3 vFp, vFn;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSkin = skin; vFp = (modelMatrix * vec4(position, 1.)).xyz; vFn = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vSkin; varying vec3 vFp, vFn; uniform vec4 fcRect[16]; uniform float fcDepth[16]; uniform vec3 fcSun; float fcWall = 1., fcGlass = 0.;
float fcHash(vec2 p){ p = mod(p, 157.); return fract(sin(dot(p, vec2(41.31, 289.17))) * 7541.33); }`)
      .replace('#include <map_fragment>', far ? '#include <map_fragment>' : `
 vec2 fgx = dFdx(vMapUv), fgy = dFdy(vMapUv), fuv = vMapUv, fcell = floor(vMapUv * 4.), floc = fract(vMapUv * 4.); floc.y = 1. - floc.y;
 int ftile = int(clamp(fcell.x + (3. - fcell.y) * 4., 0., 15.)); float fkind = floor(vSkin + .001), frnd = fract(vSkin + .001) , fshade = 1.; vec4 fR = fcRect[ftile]; vec3 fjamb = vec3(-1.);
 bool fin = floc.x > fR.x && floc.x < fR.z && floc.y > fR.y && floc.y < fR.w && abs(vFn.y) < .5;
 if (fkind == 3.) { fin = false; fcWall = 0.; }
 if (fin) { fcWall = 0.;
${deep ? `  float fdist = distance(vFp, cameraPosition), fD = fcDepth[ftile] * (1. - smoothstep(55., 75., fdist));
  if (fD > .01) { vec3 n = normalize(vec3(vFn.x, 0., vFn.z)), T = cross(vec3(0., 1., 0.), n), V = normalize(vFp - cameraPosition); vec2 S = vec2(3.3, 3.1), a = fR.xy * S, b = fR.zw * S, q = floc * S;
   vec3 d = vec3(dot(V, T), -V.y, max(1e-3, -dot(V, n))); float tz = fD / d.z, tx = ((d.x > 0. ? b.x : a.x) - q.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), ty = ((d.y > 0. ? b.y : a.y) - q.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y), t = min(tz, min(tx, ty)); vec3 h = vec3(q, 0.) + d * t;
   if (t == tz) { vec2 l = clamp(h.xy / S, fR.xy + .002, fR.zw - .002); fuv = (fcell + vec2(l.x, 1. - l.y)) / 4.; vec2 e = min(h.xy - a, b - h.xy); fshade = .62 + .38 * smoothstep(0., .22, min(e.x, h.y - a.y)); }
   else { fjamb = vec3(.8, .76, .69) * (t == tx ? .82 : d.y > 0. ? 1. : .5) * (1. - .35 * h.z / fD); if (fcDepth[ftile] > 1.) fjamb *= .62; }
   vec3 L = vec3(dot(fcSun, T), -fcSun.y, dot(fcSun, n)); if (L.z > .02) { vec2 o = h.xy + L.xy * (h.z / L.z); vec2 g = min(o - a, b - o); fshade *= mix(.5, 1., smoothstep(-.015, .025, min(g.x, g.y))); }
  }` : ''}
 }
 vec4 sampledDiffuseColor = textureGrad(map, fuv, fgx, fgy);
 if (fjamb.x >= 0.) sampledDiffuseColor.rgb = fjamb; else if (fin && (ftile == ${TILE.curtain} || ftile == ${TILE.twin} || ftile == ${TILE.door})) fcGlass = smoothstep(.01, .05, sampledDiffuseColor.b - sampledDiffuseColor.r * 1.02);
 if (fcGlass > 0.) sampledDiffuseColor.rgb *= mix(1., .35 + frnd * .75, fcGlass);
 if (fkind == 3.) sampledDiffuseColor.rgb = vec3(.62, .585, .525);
 sampledDiffuseColor.rgb *= fshade; if (${BARE.map((t) => `ftile == ${t}`).join(' || ')}) fcWall = 0.;
 float ftrim = fR.x < 1.5 && abs(vFn.y) < .5 ? step(fR.x - .045, floc.x) * step(floc.x, fR.z + .045) * step(fR.y - .04, floc.y) * step(floc.y, fR.w + .06) : 0.; fcWall *= 1. - ftrim;
 if (fcWall > 0. && fkind > .5) { float lum = dot(sampledDiffuseColor.rgb, vec3(.3, .55, .15)); vec3 plain = vec3(mix(.74, lum, .55) * 1.12);
  if (fkind == 2.) { vec3 n = normalize(vec3(vFn.x, 0., vFn.z)); vec2 w = vec2(dot(vFp, cross(vec3(0., 1., 0.), n)), vFp.y) / vec2(.66, .31); float row = floor(w.y), off = fcHash(vec2(row, 3.)) * .6; w.x += off + mod(row, 2.) * .5; vec2 id = vec2(floor(w.x), row), c = fract(w), fw = fwidth(vec2(w.x - off, w.y)); vec2 j = smoothstep(vec2(0.), vec2(.018, .04) + fw, min(c, 1. - c)); float lod = 1. - smoothstep(.25, .8, max(fw.x, fw.y)); float hs = fcHash(id);
   plain *= mix(1., (.92 + hs * .13) * mix(.68, 1., min(j.x, j.y)), lod); plain *= mix(vec3(1.), vec3(1.02, .98, .9), step(.7, hs) * lod); }
  if (fkind == 4. && vFp.y < 1.15) plain *= vec3(.62, .66, .7); if (fkind == 4.) plain *= 1. - .5 * smoothstep(.03, .0, abs(vFp.y - 1.15));
  sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, plain, .93); }
 diffuseColor *= sampledDiffuseColor;`)
      .replace('#include <color_fragment>', far ? '#include <color_fragment>' : ' { float cl = dot(vColor.rgb, vec3(.33)); diffuseColor.rgb *= mix(vec3(cl), vColor.rgb, max(fcWall, step(2.5, vSkin) * step(vSkin, 3.999))); }')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .09, fcGlass);');
  };
  m.customProgramCacheKey = () => `${key}|facade${deep}${far}`; return m;
}
