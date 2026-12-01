// A torch's flame: a card turned to the camera with a flame drawn on it by a shader (a tongue of
// fire licking up out of a hot white core, its edge going red, wavering in noise that runs up
// it), in place of a glowing ball. It stays a MeshBasicMaterial with its colour in `color`, so
// the fog (board.js) dims it like anything else; the patch goes on after the cell clones it
// (`userData.flame`), since clone() drops onBeforeCompile. `flameTime` is shared by them all.

import * as THREE from 'three';

export const flameTime = { value: 0 };

/** The card: its foot at the flame's old centre, the tongue rising above. */
export const FLAME_GEO = (() => {
  const g = new THREE.PlaneGeometry(0.17, 0.21).translate(0, 0.065, 0);
  g.setAttribute('fuv', g.getAttribute('uv').clone());
  g.userData.shared = true;
  return g;
})();

const done = new WeakSet();

/** A fresh flame material of `color` (patched once it's in its cell: `flameShader`). */
export function flameMaterial(color) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  m.userData.flame = true;
  return m;
}

/** `time` is the uniform the flame reads (the board's clock, or a renderer's own: hearth.js). */
export function flameShader(material, time = flameTime) {
  if (done.has(material)) return material;
  done.add(material);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFlameTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec2 fuv;\nvarying vec2 vFuv;\nvarying float vFseed;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFuv = fuv;\nvFseed = dot(modelMatrix[3].xz, vec2(1.7, 3.1));');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `uniform float uFlameTime;
varying vec2 vFuv;
varying float vFseed;
float fHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(fHash(i), fHash(i + vec2(1.0, 0.0)), u.x), mix(fHash(i + vec2(0.0, 1.0)), fHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
void main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float t = uFlameTime * 2.6 + vFseed;
        float y = vFuv.y;
        float n = fNoise(vec2(vFuv.x * 4.0, y * 3.0 - t)) * 0.6 + fNoise(vec2(vFuv.x * 9.0, y * 6.0 - t * 1.7)) * 0.4;
        float x = vFuv.x - 0.5 + (n - 0.5) * 0.28 * y; // licks sideways more toward the tip
        float w = 0.42 * pow(max(1.0 - y, 0.0), 0.7) * smoothstep(0.0, 0.16, y + 0.04); // a teardrop
        float d = abs(x) / max(w, 1e-3);
        float body = smoothstep(1.0, 0.45, d) * smoothstep(1.0, 0.62, y + (n - 0.5) * 0.35);
        float core = smoothstep(0.55, 0.0, d) * smoothstep(0.55, 0.12, y);
        vec3 edge = diffuseColor.rgb * vec3(1.0, 0.55, 0.32);
        vec3 col = mix(edge, diffuseColor.rgb, smoothstep(0.0, 0.7, body));
        col = mix(col, max(diffuseColor.rgb, vec3(0.0)) * 0.35 + vec3(0.62, 0.58, 0.5), core); // the white heart, kept off pure white
        diffuseColor = vec4(col, body * diffuseColor.a);
      }`);
  };
  material.customProgramCacheKey = () => 'flame';
  material.needsUpdate = true;
  return material;
}
