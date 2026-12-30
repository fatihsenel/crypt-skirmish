// Animated 3D Active-Hero Turn Halo & Overhead Turn Spotlight Cone (Item 1).
// Tracks the active hero with a rotating double-ring compass halo + soft golden spotlight cone.

import * as THREE from 'three';
import { calm } from './tween.js';

export function createTurnHalo(stage) {
  if (!stage?.scene) return null;

  const group = new THREE.Group();
  group.name = 'active-turn-halo';
  group.visible = false;

  // Outer rotating gold ring
  const outerGeo = new THREE.RingGeometry(0.46, 0.54, 32);
  outerGeo.rotateX(-Math.PI / 2);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xf0cf7b,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.position.y = 0.045;

  // Inner counter-rotating hex compass ring
  const innerGeo = new THREE.RingGeometry(0.32, 0.37, 6);
  innerGeo.rotateX(-Math.PI / 2);
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xffe9a8,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.position.y = 0.05;

  // Soft translucent overhead turn spotlight cone
  const coneGeo = new THREE.CylinderGeometry(0.14, 0.56, 2.35, 16, 1, true);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xf0cf7b,
    transparent: true,
    opacity: 0.085,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.position.y = 1.22;

  for (const m of [outer, inner, cone]) {
    m.userData.noAO = true;
    m.userData.noReflect = true;
    m.raycast = () => {};
  }
  group.userData.noAO = true;
  group.userData.noReflect = true;
  group.add(outer, inner, cone);
  stage.scene.add(group);

  let targetX = 0;
  let targetZ = 0;
  let targetY = 0;
  let t = 0;

  const focus = (unit, liftY = 0) => {
    if (!unit || !unit.alive || unit.team !== 'heroes') {
      group.visible = false;
      return;
    }
    targetX = unit.x;
    targetZ = unit.z;
    targetY = liftY;
    if (!group.visible) {
      group.position.set(targetX, targetY, targetZ);
      group.visible = true;
    }
  };

  const tick = (dt) => {
    if (!group.visible) return;
    const step = Math.min(0.05, dt || 0.016);
    t += step;
    const lerp = Math.min(1, step * 12);
    group.position.x += (targetX - group.position.x) * lerp;
    group.position.y += (targetY - group.position.y) * lerp;
    group.position.z += (targetZ - group.position.z) * lerp;
    if (!calm()) {
      outer.rotation.y += step * 0.85;
      inner.rotation.y -= step * 1.35;
      const pulse = 1 + Math.sin(t * 3.4) * 0.045;
      outer.scale.set(pulse, 1, pulse);
      coneMat.opacity = 0.075 + Math.sin(t * 2.6) * 0.02;
    }
  };

  const dispose = () => {
    stage.scene.remove(group);
    outerGeo.dispose();
    outerMat.dispose();
    innerGeo.dispose();
    innerMat.dispose();
    coneGeo.dispose();
    coneMat.dispose();
  };

  return { focus, tick, dispose };
}
