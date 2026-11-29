// Bounce light, a fake of the light that comes back off lit surfaces: the floor under a torch
// or a brazier throws a warm glow onto the walls and figures near it, and a pool a cool one.
// Real lights for that would cost a light each (and recompile every material when the count
// changed), so it's a shader patch instead: up to MAX glowing spots in shared uniforms, each a
// position, a colour and a reach, added to a material's emission times its own colour (so the
// fog, which darkens that colour, darkens it too). The board fills the spots each frame
// (`setBounce`), following the torches' flicker; the stage hands over the camera (`bounceView`).

import * as THREE from 'three';

export const MAX = 12;

const U = {
  uBouncePos: { value: Array.from({ length: MAX }, () => new THREE.Vector3()) },
  uBounceCol: { value: Array.from({ length: MAX }, () => new THREE.Color(0, 0, 0)) },
  uBounceReach: { value: new Array(MAX).fill(1) },
  uBounceCount: { value: 0 }, // how many are lit: the loop stops there
  uBounceView: { value: new THREE.Matrix4() }, // view space to world (the camera's matrixWorld)
};

let used = 0;

/** Starts a frame's spots; then `addBounce` each, then `endBounce`. */
export function beginBounce() {
  used = 0;
}

/** A glowing spot at (x, y, z), `color` (a THREE.Color or hex) times `strength`, reaching `reach`. */
export function addBounce(x, y, z, color, strength, reach) {
  if (used >= MAX || strength <= 0.001) return;
  U.uBouncePos.value[used].set(x, y, z);
  const c = U.uBounceCol.value[used];
  if (color.isColor) c.copy(color); else c.setHex(color);
  c.multiplyScalar(strength);
  U.uBounceReach.value[used] = reach;
  used++;
}

/** The rest of the spots go dark. */
export function endBounce() {
  for (let i = used; i < MAX; i++) U.uBounceCol.value[i].setRGB(0, 0, 0);
  U.uBounceCount.value = used;
}

/** The camera the next frame is drawn from. */
export function bounceView(camera) {
  U.uBounceView.value.copy(camera.matrixWorld);
}

const FRAG_HEAD = `
#define BOUNCE_MAX ${MAX}
uniform vec3 uBouncePos[BOUNCE_MAX];
uniform vec3 uBounceCol[BOUNCE_MAX];
uniform float uBounceReach[BOUNCE_MAX];
uniform mat4 uBounceView;
uniform int uBounceCount;
`;
const FRAG_BODY = `
{
  vec3 bP = (uBounceView * vec4(-vViewPosition, 1.0)).xyz;
  vec3 bN = normalize(mat3(uBounceView) * normal);
  vec3 bSum = vec3(0.0);
  for (int i = 0; i < BOUNCE_MAX; i++) {
    if (i >= uBounceCount) break;
    vec3 d = uBouncePos[i] - bP;
    float l = length(d);
    float f = clamp(1.0 - l / uBounceReach[i], 0.0, 1.0);
    if (f <= 0.0) continue; // out of its reach
    bSum += uBounceCol[i] * (f * f) * (0.45 + 0.55 * max(dot(bN, d / max(l, 1e-4)), 0.0));
  }
  totalEmissiveRadiance += diffuseColor.rgb * bSum;
}
`;

const done = new WeakSet();

/** Lets a lit `material` take the bounce light (patched once; chains other patches). */
export function bounceLight(material) {
  if (done.has(material) || !material.isMeshStandardMaterial) return material;
  done.add(material);
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    Object.assign(shader.uniforms, U);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${FRAG_HEAD}\nvoid main() {`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${FRAG_BODY}`);
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${key ? key() : ''}|bounce`;
  material.needsUpdate = true;
  return material;
}
