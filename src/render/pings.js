// Tactical 3D tile pings, curved planning arrows & emote beacons (lazy-loaded):
// expanding glowing ring + vertical light beam + optional arched 3D arrow from hero to target tile.

import * as THREE from 'three';
import { liftAt } from './board.js';
import { tween, easeOut, linear, keepAwake } from './tween.js';

const KIND = {
  move:  { color: 0x66d9ff, label: 'Move here',  style: 'heal' },
  focus: { color: 0xff5a5a, label: 'Focus!',     style: 'crit' },
  push:  { color: 0xf0cf7b, label: 'Push here!', style: 'warn' },
  heal:  { color: 0x4ade80, label: 'Heal here!', style: 'heal' },
  warn:  { color: 0xffa93a, label: 'Watch out!', style: 'warn' },
  emote: { color: 0xc084fc, label: '',           style: 'heal' },
};

const RING_GEO = new THREE.RingGeometry(0.18, 0.28, 24);
RING_GEO.rotateX(-Math.PI / 2);
RING_GEO.userData.shared = true;

const BEAM_GEO = new THREE.CylinderGeometry(0.03, 0.08, 1.35, 10, 1, true);
BEAM_GEO.translate(0, 0.68, 0);
BEAM_GEO.userData.shared = true;

const HEAD_GEO = new THREE.ConeGeometry(0.14, 0.32, 10);
HEAD_GEO.rotateX(Math.PI / 2);
HEAD_GEO.userData.shared = true;

const NOOP = () => {};

/** Show a temporary glowing 3D ping beacon on tile (x, z), plus an optional curved 3D arrow from (fromX, fromZ). */
export function showPing(stage, { x, z, kind = 'move', name = '', fromX = null, fromZ = null, emote = '' }, floatText = null) {
  const cfg = KIND[kind] ?? KIND.move;
  const y = liftAt(x, z);
  const g = new THREE.Group();
  g.userData.noAO = true;
  g.userData.noReflect = true;
  g.position.set(x, y, z);

  const ringMat = new THREE.MeshBasicMaterial({
    color: cfg.color,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(RING_GEO, ringMat);
  ring.position.y = 0.04;
  ring.userData.noAO = true;
  ring.userData.noReflect = true;
  ring.raycast = NOOP;

  const beamMat = new THREE.MeshBasicMaterial({
    color: cfg.color,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(BEAM_GEO, beamMat);
  beam.userData.noAO = true;
  beam.userData.noReflect = true;
  beam.raycast = NOOP;

  g.add(ring, beam);

  // Optional 3D curved tactical planning arrow from hero tile -> target tile
  let arrowGroup = null;
  let arrowGeo = null;
  let arrowMat = null;
  const hasArrow = typeof fromX === 'number' && typeof fromZ === 'number' && (fromX !== x || fromZ !== z);
  if (hasArrow) {
    const fy = liftAt(fromX, fromZ) + 0.25;
    const ty = y + 0.25;
    const dist = Math.hypot(x - fromX, z - fromZ);
    const mid = new THREE.Vector3((fromX + x) * 0.5, Math.max(fy, ty) + Math.min(2.0, 0.55 + dist * 0.24), (fromZ + z) * 0.5);
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(fromX, fy, fromZ),
      mid,
      new THREE.Vector3(x, ty, z),
    );
    arrowGeo = new THREE.TubeGeometry(curve, 20, 0.045, 7, false);
    arrowMat = new THREE.MeshBasicMaterial({
      color: cfg.color,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const shaft = new THREE.Mesh(arrowGeo, arrowMat);
    shaft.userData.noAO = true;
    shaft.userData.noReflect = true;
    shaft.raycast = NOOP;

    const head = new THREE.Mesh(HEAD_GEO, arrowMat);
    head.position.set(x, ty, z);
    const tangent = curve.getTangent(0.98);
    head.lookAt(x + tangent.x, ty + tangent.y, z + tangent.z);
    head.userData.noAO = true;
    head.userData.noReflect = true;
    head.raycast = NOOP;

    arrowGroup = new THREE.Group();
    arrowGroup.userData.noAO = true;
    arrowGroup.userData.noReflect = true;
    arrowGroup.add(shaft, head);
    stage.scene.add(arrowGroup);
  }

  stage.scene.add(g);
  const label = emote || cfg.label;
  if (label) floatText?.(stage.scene, { x, z }, name ? `${name}: ${label}` : label, cfg.style);
  keepAwake(2800);

  tween(2600, (t) => {
    const s = 0.72 + 1.18 * easeOut(Math.min(1, t * 2.1));
    ring.scale.setScalar(s);
    const fade = 1 - Math.max(0, (t - 0.6) / 0.4);
    ringMat.opacity = 0.92 * fade;
    beamMat.opacity = 0.45 * fade;
    beam.scale.y = 0.85 + 0.25 * Math.sin(t * Math.PI * 3);
    if (arrowMat) arrowMat.opacity = 0.85 * fade;
  }, linear).then(() => {
    stage.scene.remove(g);
    ringMat.dispose();
    beamMat.dispose();
    if (arrowGroup) stage.scene.remove(arrowGroup);
    arrowGeo?.dispose();
    arrowMat?.dispose();
  });
}
