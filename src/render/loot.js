// What comes out of an opened chest, drawn: a spray of coins that arcs over to the hero who
// opened it, and each find (a potion, a scroll, a piece of gear) floating up out of the chest with
// a glint, turning, then flying to the hero. Drawn only; under reduced motion the finds simply
// glint where they are and fade.

import * as THREE from 'three';
import { tween, wait, calm, linear, easeOut } from './tween.js';
import { glintFx } from './effects.js';
import { liftAt } from './board.js';

const GOLD = new THREE.MeshStandardMaterial({ color: 0xd8a84a, metalness: 0.8, roughness: 0.35, emissive: 0x3a2508 });
const COIN = new THREE.CylinderGeometry(0.035, 0.035, 0.01, 10);

/** A small model of a find (by its kind in game/items.js). */
function trinket(kind) {
  const g = new THREE.Group();
  const add = (geo, color, opts = {}) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.4, ...opts }));
    g.add(m);
    return m;
  };
  if (kind === 'potion') {
    add(new THREE.SphereGeometry(0.07, 10, 8), 0xc0283a, { emissive: 0x500810, transparent: true, opacity: 0.9 });
    add(new THREE.CylinderGeometry(0.02, 0.025, 0.06, 8), 0xd8d0c0).position.y = 0.08;
    add(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 8), 0x6b4a2a).position.y = 0.12;
  } else if (kind === 'scroll') {
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 10).rotateZ(Math.PI / 2), 0xe8dcb8);
    for (const x of [-0.1, 0.1]) add(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 6).rotateZ(Math.PI / 2), 0x6b4a2a).position.x = x;
    add(new THREE.BoxGeometry(0.03, 0.074, 0.074), 0xa02020).position.x = 0.02; // the seal ribbon
  } else if (kind === 'supply') {
    add(new THREE.CylinderGeometry(0.045, 0.055, 0.12, 8), 0x7a6a4a);
    add(new THREE.CylinderGeometry(0.015, 0.015, 0.04, 6), 0xd8d0c0).position.y = 0.08;
  } else {
    // Gear: a gleaming gem in a gold setting.
    add(new THREE.OctahedronGeometry(0.06), 0x6ab0e0, { metalness: 0.3, roughness: 0.15, emissive: 0x10304a });
    const ring = add(new THREE.TorusGeometry(0.07, 0.012, 6, 16), 0xd8a84a, { metalness: 0.8, roughness: 0.3 });
    ring.rotation.x = Math.PI / 2;
  }
  return g;
}

function dispose(g) {
  g.removeFromParent();
  g.traverse((m) => { if (m.isMesh) { m.geometry !== COIN && m.geometry.dispose(); m.material !== GOLD && m.material.dispose(); } });
}

/** Where a figure's chest is: `to` (a unit) at its tile, about half its height up. */
const chestOf = (to) => new THREE.Vector3(to.x, liftAt(to.x, to.z) + 0.55, to.z);

/** Coins burst out of the chest at `from` and arc over to `to` (a hero), one after another. */
function coins(scene, from, to, count = 12) {
  const start = new THREE.Vector3(from.x, liftAt(from.x, from.z) + 0.35, from.z);
  const end = chestOf(to);
  return Promise.all(Array.from({ length: count }, async (_, i) => {
    const c = new THREE.Mesh(COIN, GOLD);
    c.castShadow = true;
    c.position.copy(start);
    scene.add(c);
    const side = new THREE.Vector3((Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.5);
    const h = 0.7 + Math.random() * 0.4;
    const spin = new THREE.Vector3(8 + Math.random() * 10, Math.random() * 6, 6 + Math.random() * 8);
    await wait(i * 45);
    await tween(620, (t) => {
      c.position.lerpVectors(start, end, t).addScaledVector(side, Math.sin(t * Math.PI));
      c.position.y += Math.sin(t * Math.PI) * h;
      c.rotation.set(spin.x * t, spin.y * t, spin.z * t);
      c.scale.setScalar(t > 0.85 ? 1 - (t - 0.85) / 0.15 : 1);
    }, linear);
    c.removeFromParent();
  }));
}

/** One find: up out of the chest, turning in a glint, then over to the hero. */
async function find(scene, kind, from, to, delay) {
  await wait(delay);
  const g = trinket(kind);
  const base = new THREE.Vector3(from.x, liftAt(from.x, from.z) + 0.3, from.z);
  const top = base.clone().setY(base.y + 0.75);
  g.position.copy(base);
  scene.add(g);
  glintFx(scene, { x: from.x, z: from.z }, { color: kind === 'potion' ? 0xe05060 : kind === 'gear' ? 0x80c8ff : 0xe8d8a0, count: 6, y: top.y - 0.2 });
  await tween(480, (t) => {
    g.position.lerpVectors(base, top, t);
    g.rotation.y = t * Math.PI * 1.5;
    g.scale.setScalar(0.3 + 0.7 * t);
  }, easeOut);
  await tween(420, (t) => { g.rotation.y = Math.PI * 1.5 + t * Math.PI; g.position.y = top.y + Math.sin(t * Math.PI * 2) * 0.03; }, linear);
  const end = chestOf(to);
  await tween(380, (t) => {
    g.position.lerpVectors(top, end, t * t);
    g.rotation.y += 0.25;
    g.scale.setScalar(1 - 0.7 * t);
  }, linear);
  dispose(g);
}

/**
 * Loot comes out of the chest at `from` (x, z) for hero `to`: coins whenever there's anything, and
 * each find in `loot` (the kinds of game/items.js). Resolves when it's all landed.
 */
export function lootFx(scene, from, to, kinds) {
  if (!kinds.length) return Promise.resolve();
  if (calm()) return glintFx(scene, from, { count: 8, y: liftAt(from.x, from.z) + 0.5 });
  return Promise.all([coins(scene, from, to), ...kinds.map((k, i) => find(scene, k, from, to, 150 + i * 260))]);
}
