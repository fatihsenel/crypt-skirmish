// Stone grain: the dungeon pack's floors and walls are flat colours on an atlas, so a shader
// patch gives them a stone surface by where they stand in the world (no UVs needed): a mottled
// colour, worn pits and a bumpy normal that catches the torchlight. The bumps are worked out
// from the screen-space change in height, like a bump map, so there's no texture to load.
// Kept to broad frequencies (a few to a tile) so the iso camera never sees it shimmer.

const KINDS = { floor: { depth: 0.06, tone: 0.34 }, wall: { depth: 0.045, tone: 0.3 } };

const VERT_HEAD = `
varying vec3 vGrainPos;
varying vec3 vGrainN;
`;
const VERT_BODY = `
  vec4 grainP = vec4(transformed, 1.0);
  vec3 grainN = objectNormal;
  #ifdef USE_INSTANCING
    grainP = instanceMatrix * grainP;
    grainN = mat3(instanceMatrix) * grainN;
  #endif
  vGrainPos = (modelMatrix * grainP).xyz;
  vGrainN = normalize(mat3(modelMatrix) * grainN);
`;

const FRAG_HEAD = `
uniform float uGrainDepth;
uniform float uGrainTone;
varying vec3 vGrainPos;
varying vec3 vGrainN;
float grainHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float grainNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(grainHash(i), grainHash(i + vec2(1.0, 0.0)), u.x),
             mix(grainHash(i + vec2(0.0, 1.0)), grainHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
// 0..1: high is proud stone, low is a worn pit or a crack.
float grainHeight(vec3 p, vec3 n) {
  vec3 a = abs(n);
  vec2 uv = a.y > max(a.x, a.z) ? p.xz : (a.x > a.z ? p.zy : p.xy);
  float h = grainNoise(uv * 3.1) * 0.5 + grainNoise(uv * 7.3 + 11.0) * 0.32 + grainNoise(uv * 13.7 + 5.0) * 0.18;
  float pit = smoothstep(0.7, 0.86, grainNoise(uv * 5.3 + 3.7));
  return clamp(h - pit * 0.45, 0.0, 1.0);
}
`;

const done = new WeakSet(); // not userData: that's copied by clone(), the patch isn't

/** Patches `material` (once) with a stone grain of `kind` ('floor' or 'wall'). */
export function stoneGrain(material, kind = 'floor') {
  const k = KINDS[kind] ?? KINDS.floor;
  if (done.has(material) || !material.isMeshStandardMaterial) return material;
  done.add(material);
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    shader.uniforms.uGrainDepth = { value: k.depth };
    shader.uniforms.uGrainTone = { value: k.tone };
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${VERT_HEAD}\nvoid main() {`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${FRAG_HEAD}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float gH = grainHeight(vGrainPos, vGrainN);
      diffuseColor.rgb *= 1.0 - uGrainTone * 0.5 + uGrainTone * gH;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + (0.45 - gH) * 0.12, 0.0, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec3 sp = -vViewPosition;
        vec3 dpx = dFdx(sp), dpy = dFdy(sp);
        float hx = dFdx(gH) * uGrainDepth, hy = dFdy(gH) * uGrainDepth;
        vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
        float det = dot(dpx, r1);
        vec3 grad = sign(det) * (hx * r1 + hy * r2);
        vec3 bumped = abs(det) * normal - grad;
        if (dot(bumped, bumped) > 1e-12) normal = normalize(bumped);
      }`);
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${key ? key() : ''}|grain-${kind}`;
  material.needsUpdate = true;
  return material;
}
