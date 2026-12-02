// Tactical 3D tile pings for Co-op rooms (lazy-loaded): expanding glowing ring + vertical
// light beam + floating callout so teammates can signal moves, focus targets, or hazards.

import * as THREE from 'three';
import { liftAt } from './board.js';
import { tween, easeOut, linear, keepAwake } from './tween.js';

const KIND = {
  move: { color: 0x66d9ff, label: 'Move here', style: 'heal' },
  focus: { color: 0xff6b5a, label: 'Focus!', style: 'warn' },
  warn: { color: 0xffc94a, label: 'Watch out!', style: 'warn' },
};

const RING_GEO = new THREE.RingGeometry(0.18, 0.28, 24);
RING_GEO.rotateX(-Math.PI / 2);
RING_GEO.userData.shared = true;

const BEAM_GEO = new THREE.CylinderGeometry(0.03, 0.08, 1.35, 10, 1, true);
BEAM_GEO.translate(0, 0.68, 0);
BEAM_GEO.userData.shared = true;

const NOOP = () => {};

/** Show a temporary glowing 3D ping beacon on tile (x, z). */
export function showPing(stage, { x, z, kind = 'move', name = '' }, floatText = null) {
  const cfg = KIND[kind] ?? KIND.move;
  const y = liftAt(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const ringMat = new THREE.MeshBasicMaterial({
    color: cfg.color,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(RING_GEO, ringMat);
  ring.position.y = 0.035;
  ring.userData.noAO = true;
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
  beam.raycast = NOOP;

  g.add(ring, beam);
  stage.scene.add(g);
  floatText?.(stage.scene, { x, z }, name ? `${name}: ${cfg.label}` : cfg.label, cfg.style);
  keepAwake(2400);

  tween(2200, (t) => {
    const s = 0.7 + 1.1 * easeOut(Math.min(1, t * 2.2));
    ring.scale.setScalar(s);
    const fade = 1 - Math.max(0, (t - 0.55) / 0.45);
    ringMat.opacity = 0.9 * fade;
    beamMat.opacity = 0.45 * fade;
    beam.scale.y = 0.85 + 0.25 * Math.sin(t * Math.PI * 3);
  }, linear).then(() => {
    stage.scene.remove(g);
    ringMat.dispose();
    beamMat.dispose();
  });
}
