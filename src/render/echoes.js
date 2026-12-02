// Spectral markers for fallen-hero echoes in daily & weekly crypts (lazy-loaded).
// Each echo marks a tile where another player's hero fell, respecting fog of war.

import * as THREE from 'three';
import { key } from '../game/grid.js';
import { liftAt } from './board.js';
import { calm } from './tween.js';

const RING_GEO = new THREE.RingGeometry(0.17, 0.24, 18);
RING_GEO.rotateX(-Math.PI / 2);
RING_GEO.userData.shared = true;

const WISP_GEO = new THREE.OctahedronGeometry(0.08, 1);
WISP_GEO.userData.shared = true;

const NOOP_RAYCAST = () => {};

/**
 * Mount fallen-hero echoes onto `board`. Stores them in `board.echoes` (key -> echo)
 * for hover hints, registers each group with `board.addToCell` for fog of war, and
 * gently animates the wisps until `board.dispose()`.
 */
export function mountEchoes(board, echoes) {
  if (!board || !Array.isArray(echoes) || !echoes.length) return;
  board.echoes = new Map();
  const wisps = [];

  for (const e of echoes) {
    if (!Number.isInteger(e.x) || !Number.isInteger(e.z)) continue;
    if (!board.grid.inBounds(e.x, e.z) || board.grid.isWall(e.x, e.z)) continue;
    const k = key(e.x, e.z);
    if (board.echoes.has(k)) continue;
    board.echoes.set(k, e);

    const many = (e.count ?? 1) > 1;
    const g = new THREE.Group();
    const y0 = liftAt(e.x, e.z);
    g.position.set(e.x, y0, e.z);

    const ringMat = new THREE.MeshBasicMaterial({
      color: many ? 0x9be6ff : 0x74c8f0,
      transparent: true,
      opacity: many ? 0.55 : 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(RING_GEO, ringMat);
    ring.position.y = 0.024;
    if (many) ring.scale.setScalar(1.16);
    ring.userData.noAO = true;
    ring.userData.notFloor = true;
    ring.raycast = NOOP_RAYCAST;

    const wispMat = new THREE.MeshBasicMaterial({
      color: many ? 0xc8f3ff : 0x9edbff,
      transparent: true,
      opacity: many ? 0.72 : 0.58,
      depthWrite: false,
    });
    const wisp = new THREE.Mesh(WISP_GEO, wispMat);
    const baseY = 0.32;
    wisp.position.y = baseY;
    wisp.scale.set(0.8, 1.45, 0.8);
    wisp.userData.noAO = true;
    wisp.userData.notFloor = true;
    wisp.raycast = NOOP_RAYCAST;

    g.add(ring, wisp);
    board.group.add(g);
    const cell = board.addToCell(e.x, e.z, g);
    cell.applied = null;
    wisps.push({ wisp, baseY, phase: (e.x * 1.7 + e.z * 2.3) % (Math.PI * 2) });
  }

  if (!wisps.length) return;
  board.fogDirty = true;

  let t = 0;
  const tick = (dt) => {
    if (calm()) return;
    t += dt;
    for (const w of wisps) {
      const s = Math.sin(t * 2.1 + w.phase);
      w.wisp.position.y = w.baseY + s * 0.055;
      w.wisp.rotation.y = t * 0.9 + w.phase;
    }
  };
  board.stage.tickers.add(tick);
  board.echoesDispose = () => {
    board.stage.tickers.delete(tick);
    board.echoes?.clear();
  };
}
