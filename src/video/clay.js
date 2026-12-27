// Superficie de arcilla: huellas y bultos calculados en el propio objeto, que cambian 8 veces por segundo como en el stop-motion.
export function clayMaterial(material) {
  const uniforms = { uBoil: { value: 0 } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vClay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvClay = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) + instanceColor * 7.0;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vClay;
uniform float uBoil;
float clayHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float clayNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(clayHash(i), clayHash(i + vec3(1,0,0)), f.x), mix(clayHash(i + vec3(0,1,0)), clayHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(clayHash(i + vec3(0,0,1)), clayHash(i + vec3(1,0,1)), f.x), mix(clayHash(i + vec3(0,1,1)), clayHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float clayHeight(vec3 p) {
  float lumps = clayNoise(p * 2.6 + uBoil);
  float grain = clayNoise(p * 11.0 + uBoil * 2.0);
  float print = sin(length(p.xy * vec2(1.0, 1.25) + lumps * 0.5) * 52.0) * smoothstep(0.52, 0.72, clayNoise(p * 1.7 + 4.0));
  return lumps * 0.085 + grain * 0.014 + print * 0.0028;
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  float h = clayHeight(vClay);
  vec2 slope = vec2(dFdx(h), dFdy(h));
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1) * faceDirection;
  normal = normalize(abs(det) * normal - sign(det) * (slope.x * r1 + slope.y * r2));
}`);
  };
  material.customProgramCacheKey = () => 'clay';
  return { material, boil: (t) => { uniforms.uBoil.value = (Math.floor(t * 8) % 4) * 0.35; } };
}
