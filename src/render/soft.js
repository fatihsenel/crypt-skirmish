// Soft edges where an effect meets the floor: a puff of smoke or a fireball cut off by the floor
// in a hard line looks like a paper cut-out, so these fade out over the last `band` above the
// ground instead. Works by the fragment's height in the world, so it needs no depth texture
// (there's none without Glow) and costs a varying and a smoothstep.

const done = new WeakSet();

/** Patches a SpriteMaterial or a MeshBasicMaterial to fade out toward `ground` (world y). */
export function softGround(material, ground = 0, band = 0.24) {
  if (done.has(material)) return material;
  done.add(material);
  const uniforms = { uSoftGround: { value: ground }, uSoftBand: { value: band } };
  material.userData.soft = uniforms.uSoftGround; // to move it later: .value = y
  const sprite = material.isSpriteMaterial;
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying float vSoftY;\nvoid main() {')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
      ${sprite ? 'vSoftY = (inverse(viewMatrix) * mvPosition).y;' : 'vSoftY = (modelMatrix * vec4(transformed, 1.0)).y;'}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float uSoftGround;\nuniform float uSoftBand;\nvarying float vSoftY;\nvoid main() {')
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      diffuseColor.a *= smoothstep(uSoftGround, uSoftGround + uSoftBand, vSoftY);`);
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${key ? key() : ''}|soft`;
  material.needsUpdate = true;
  return material;
}
