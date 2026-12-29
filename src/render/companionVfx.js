// Floating 3D Crypt Companion renderer (lazy-loaded by src/main.js).
// Spawns an animated glowing companion (octahedron core + orbiting halo ring) hovering
// beside the party leader on the 3D board.

import * as THREE from 'three';
import { COMPANIONS } from '../game/companions.js';

export function createCompanionVfx(stage, companionId, getAnchor) {
  const meta = COMPANIONS[companionId];
  if (!meta || !stage?.scene) return null;

  const group = new THREE.Group();
  group.name = `companion-${companionId}`;

  const coreGeo = new THREE.OctahedronGeometry(0.18, 0);
  const coreMat = new THREE.MeshStandardMaterial({
    color: meta.color,
    emissive: meta.color,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.35,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(core);

  const ringGeo = new THREE.TorusGeometry(0.28, 0.025, 8, 24);
  const ringMat = new THREE.MeshBasicMaterial({ color: meta.color, transparent: true, opacity: 0.75 });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2.6;
  group.add(ring);

  stage.scene.add(group);

  let t = 0;
  let curX = 0;
  let curZ = 0;
  const init = getAnchor?.();
  if (init) { curX = init.x + 0.55; curZ = init.z - 0.55; }

  const tick = (dt) => {
    const step = Math.min(0.05, dt || 0.016);
    t += step;
    const anchor = getAnchor?.();
    if (anchor) {
      const tx = anchor.x + Math.cos(t * 1.1) * 0.55;
      const tz = anchor.z + Math.sin(t * 1.1) * 0.55;
      curX += (tx - curX) * Math.min(1, step * 4);
      curZ += (tz - curZ) * Math.min(1, step * 4);
    }
    group.position.set(curX, 1.35 + Math.sin(t * 3.1) * 0.14, curZ);
    core.rotation.y += step * 1.8;
    ring.rotation.z -= step * 2.2;
  };

  const dispose = () => {
    stage.scene.remove(group);
    coreGeo.dispose();
    coreMat.dispose();
    ringGeo.dispose();
    ringMat.dispose();
  };

  return { companionId, group, tick, dispose };
}
