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
uniform float uGrainLow;
varying vec3 vGrainPos;
varying vec3 vGrainN;
float grainHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float grainNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(grainHash(i), grainHash(i + vec2(1.0, 0.0)), u.x),
             mix(grainHash(i + vec2(0.0, 1.0)), grainHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
vec2 grainUV(vec3 p, vec3 n) {
  vec3 a = abs(n);
  return a.y > max(a.x, a.z) ? p.xz : (a.x > a.z ? p.zy : p.xy);
}
// 0..1: high is proud stone, low is a worn pit or a crack.
float grainHeight(vec3 p, vec3 n) {
  vec2 uv = grainUV(p, n);
  float h = grainNoise(uv * 3.1) * 0.5 + grainNoise(uv * 7.3 + 11.0) * 0.32 + grainNoise(uv * 13.7 + 5.0) * 0.18;
  float pit = smoothstep(0.7, 0.86, grainNoise(uv * 5.3 + 3.7));
  return clamp(h - pit * 0.45, 0.0, 1.0);
}
`;

// Each act's stone (render/mood.js `actFor`): the first keeps plain crypt stone; then moss in
// the low spots, violet veins, warm sandstone with drifts, soot, and rime on the proud stone.
// Albedo only and kept dim, so none of it reaches the glow's threshold.
const ACT_STONE = [
  '',
  `{ float m = smoothstep(0.5, 0.78, grainNoise(gUV * 1.6 + 21.0)) * (1.0 - gH) * uGrainLow;
     diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.6, 0.9, 0.48), m * 0.75); }`,
  `{ float v = 1.0 - smoothstep(0.0, 0.05, abs(grainNoise(gUV * 2.2 + 7.0) - 0.5));
     diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 0.72, 1.18), v * 0.6); }`,
  `{ diffuseColor.rgb *= vec3(1.1, 1.0, 0.84);
     float s = smoothstep(0.58, 0.85, grainNoise(gUV * 1.2 + 4.0)) * uGrainLow;
     diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.28, 1.1, 0.78), s * 0.55); }`,
  `{ float s = smoothstep(0.48, 0.85, grainNoise(gUV * 1.4 + 3.0));
     diffuseColor.rgb *= mix(vec3(1.05, 0.96, 0.93), vec3(0.55, 0.5, 0.5), s * 0.8); }`,
  `{ float f = smoothstep(0.5, 0.85, gH) * smoothstep(0.42, 0.72, grainNoise(gUV * 1.9 + 9.0));
     diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.94, 0.98, 1.06), vec3(0.6, 0.68, 0.76), f * 0.55); }`,
];

const done = new WeakSet(); // not userData: that's copied by clone(), the patch isn't

/**
 * Patches `material` (once) with a stone grain of `kind` ('floor' or 'wall'), in the stone
 * of `act` (0–5, see ACT_STONE).
 */
export function stoneGrain(material, kind = 'floor', act = 0) {
  const k = KINDS[kind] ?? KINDS.floor;
  const stone = ACT_STONE[act] ?? '';
  if (done.has(material) || !material.isMeshStandardMaterial) return material;
  done.add(material);
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    shader.uniforms.uGrainDepth = { value: k.depth };
    shader.uniforms.uGrainTone = { value: k.tone };
    shader.uniforms.uGrainLow = { value: kind === 'floor' ? 1 : 0.55 }; // drifts and moss gather on floors
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${VERT_HEAD}\nvoid main() {`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${FRAG_HEAD}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float gH = grainHeight(vGrainPos, vGrainN);
      diffuseColor.rgb *= 1.0 - uGrainTone * 0.5 + uGrainTone * gH;
      vec2 gUV = grainUV(vGrainPos, vGrainN);
      ${stone}`)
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
  material.customProgramCacheKey = () => `${key ? key() : ''}|grain-${kind}-${stone ? act : 0}`;
  material.needsUpdate = true;
  return material;
}
