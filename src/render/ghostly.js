// Ghosts that look like ghosts: a specter, the banshee, a wraith or a shadow is thin in the
// middle and bright at its edges (a Fresnel term on its opacity and emission), so you see the
// room through it and its outline glows. Drawn only. `userData.ghostly` ({ color, opacity }) is
// set on the materials in gltfModels.js; the figure patches them (`ghostly`) once they're its own.

import * as THREE from 'three';

const done = new WeakSet();

export function ghostly(material) {
  const g = material.userData.ghostly;
  if (!g || done.has(material) || !material.isMeshStandardMaterial) return;
  done.add(material);
  const color = { value: new THREE.Color(g.color).multiplyScalar(0.6) };
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    shader.uniforms.uGhost = color;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 uGhost;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        vec3 gView = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);
        float gF = 1.0 - clamp(abs(dot(normal, gView)), 0.0, 1.0);
        float gEdge = gF * gF;
        totalEmissiveRadiance += uGhost * gEdge;
        diffuseColor.a *= mix(0.3, 1.25, gEdge); // thin in the middle, thick at the edge
      }`);
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${key ? key() : ''}|ghost`;
  material.needsUpdate = true;
}
