// A thin rim of light round each figure's silhouette, cool for heroes and warm for foes, so a
// figure stands off the floor at any zoom; and a soft contact shadow under its base. Drawn only.
// The rim is a Fresnel term added to the material's emission, kept dim enough (RIM) that the
// glow's bloom never catches it.

import * as THREE from 'three';

const RIMS = {
  heroes: { color: 0x9ec6ff, strength: 0.44 },
  elite: { color: 0xffcf60, strength: 0.62 },
  boss: { color: 0xff6a4a, strength: 0.68 },
  monsters: { color: 0xffa474, strength: 0.4 },
};

/** Gives a lit `material` its role's studio rim (patched once; other patches chain after it). */
export function rimLight(material, role = 'monsters') {
  if (material.userData.rim || !material.isMeshStandardMaterial && !material.isMeshLambertMaterial && !material.isMeshPhongMaterial) return;
  const spec = RIMS[role] ?? RIMS.monsters;
  const color = new THREE.Color(spec.color).multiplyScalar(spec.strength);
  material.userData.rim = { value: color };
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    shader.uniforms.uRim = material.userData.rim;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        vec3 rimView = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);
        float rimF = 1.0 - clamp(abs(dot(normal, rimView)), 0.0, 1.0);
        totalEmissiveRadiance += uRim * pow(rimF, 2.5);
      }`);
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${key ? key() : ''}|rim`;
  material.needsUpdate = true;
}

let shadowMap = null;
function shadowTexture() {
  if (shadowMap) return shadowMap;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 14, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,0.75)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.35)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  shadowMap = new THREE.CanvasTexture(c);
  return shadowMap;
}
const SHADOW_GEO = new THREE.PlaneGeometry(1.05, 1.05).rotateX(-Math.PI / 2);
SHADOW_GEO.userData.shared = true;

/** A dark soft contact shadow disc on the floor under a figure's base or dungeon prop. */
export function contactShadow(scale = 1, opacity = 0.55) {
  const mesh = new THREE.Mesh(SHADOW_GEO, new THREE.MeshBasicMaterial({
    map: shadowTexture(), transparent: true, depthWrite: false, opacity,
    polygonOffset: true, polygonOffsetFactor: -4,
  }));
  if (scale !== 1) mesh.scale.setScalar(scale);
  mesh.position.y = 0.013;
  mesh.renderOrder = 1;
  mesh.raycast = () => {};
  mesh.userData.outline = true; // not one of the figure's own meshes (flash, dissolve)
  mesh.userData.noAO = true;
  mesh.userData.notFloor = true;
  return mesh;
}
