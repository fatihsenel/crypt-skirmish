// What comes out of an opened chest, drawn: a spray of coins that arcs over to the hero who
// opened it, and each find (a potion, a scroll, a piece of gear) floating up out of the chest with
// a glint, turning, then flying to the hero. First a beam goes up from the chest in the colour of
// its best find (`rarityOf`: white for a potion or supply, blue for a scroll, violet for gear, gold
// for something to attune to or a boon). Drawn only; under reduced motion the beam shows without
// rising and the finds simply glint where they are and fade.

import * as THREE from 'three';
import { tween, wait, calm, linear, easeOut } from './tween.js';
import { glintFx } from './effects.js';
import { liftAt } from './board.js';
import { SpellLight } from './lights.js';

/** Beam colours by rarity: common, uncommon, rare, very rare. */
export const RARITY_COLORS = [0xf2ece0, 0x5aa8ff, 0xb070ff, 0xffc040];

/** How rare a find is (0-3), from its item (game/items.js); the best of `items` for a chest. */
export function rarityOf(items) {
  let best = -1;
  for (const it of items) {
    if (!it) continue;
    const r = it.attune || it.kind === 'boon' ? 3 : it.kind === 'gear' ? 2 : it.kind === 'scroll' ? 1 : 0;
    best = Math.max(best, r);
  }
  return best;
}

let beamMap = null;
/** The beam's fall-off: bright at the foot, gone at the top, soft at the sides. */
function beamTexture() {
  if (beamMap) return beamMap;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  const up = g.createLinearGradient(0, 128, 0, 0);
  up.addColorStop(0, 'rgba(255,255,255,1)');
  up.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  up.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = up;
  g.fillRect(0, 0, 64, 128);
  g.globalCompositeOperation = 'destination-in';
  const side = g.createLinearGradient(0, 0, 64, 0);
  side.addColorStop(0, 'rgba(0,0,0,0)');
  side.addColorStop(0.5, 'rgba(0,0,0,1)');
  side.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = side;
  g.fillRect(0, 0, 64, 128);
  beamMap = new THREE.CanvasTexture(c);
  return beamMap;
}

/**
 * A beam of `rarity`'s colour rises from the chest at `from`, holds while the finds come out and
 * fades. A very rare find's beam is wider and rings. Not waited on by the loot.
 */
export async function rarityBeam(scene, from, rarity) {
  if (rarity < 0) return;
  const color = RARITY_COLORS[Math.min(3, rarity)];
  const still = calm();
  const g = new THREE.Group();
  g.position.set(from.x, liftAt(from.x, from.z) + 0.25, from.z);
  const width = 0.34 + rarity * 0.08;
  const height = 2.2 + rarity * 0.5;
  const mat = new THREE.MeshBasicMaterial({
    map: beamTexture(), color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  // Two crossed cards and a thin core, so it reads from any side.
  const card = new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0);
  const core = new THREE.PlaneGeometry(width * 0.35, height * 1.1).translate(0, height * 0.55, 0);
  const coreMat = mat.clone();
  coreMat.color = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.3);
  const parts = [new THREE.Mesh(card, mat), new THREE.Mesh(card, mat), new THREE.Mesh(core, coreMat), new THREE.Mesh(core, coreMat)];
  parts[1].rotation.y = parts[3].rotation.y = Math.PI / 2;
  for (const m of parts) { m.renderOrder = 3; g.add(m); }
  // A ring spreading on the floor round the chest for the rarest.
  let ring = null;
  if (rarity >= 3 && !still) {
    ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.38, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    ring.position.y = -0.2;
    g.add(ring);
  }
  const light = new SpellLight(color, 0, 3 + rarity, 2);
  light.position.y = 0.6;
  g.add(light);
  scene.add(g);
  const glow = 0.42 + rarity * 0.1;
  await tween(still ? 1 : 260, (t) => {
    g.scale.set(1, still ? 1 : 0.2 + 0.8 * t, 1);
    mat.opacity = glow * t;
    coreMat.opacity = glow * 0.9 * t;
    light.intensity = (0.8 + rarity * 0.5) * t;
  }, easeOut);
  await tween(still ? 1400 : 1500, (t) => {
    const pulse = still ? 1 : 0.85 + 0.15 * Math.sin(t * Math.PI * 8);
    mat.opacity = glow * pulse;
    for (const m of parts) m.rotation.y += still ? 0 : 0.01;
    if (ring) {
      ring.scale.setScalar(1 + t * 3);
      ring.material.opacity = 0.8 * (1 - t);
    }
  }, linear);
  await tween(500, (t) => {
    mat.opacity = glow * (1 - t);
    coreMat.opacity = glow * 0.9 * (1 - t);
    light.intensity = (0.8 + rarity * 0.5) * (1 - t);
    if (!still) g.scale.x = g.scale.z = 1 - 0.6 * t;
  }, linear);
  g.removeFromParent();
  card.dispose();
  core.dispose();
  mat.dispose();
  coreMat.dispose();
  ring?.geometry.dispose();
  ring?.material.dispose();
}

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
