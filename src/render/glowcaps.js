// Things that glow on their own along the walls (drawn only): pale mushrooms in the Barrow and
// ice crystals in the Frozen Deep, a cluster against a wall here and there. They breathe softly,
// brighten when a figure walks past (`board.tread` → `step`) and fade back over a few seconds,
// and each glows onto the floor round it, which reads as light in a dark room. They belong to
// their tile's fog: a cluster not yet seen gives nothing away. Under `calm()` they hold still.

import * as THREE from 'three';
import { key } from '../game/grid.js';
import { calm } from './tween.js';
import { mergeMeshes } from './merge.js';

const KINDS = {
  1: { what: 'caps', colors: [0x58ffc8, 0x8cff70, 0x6ad8ff] }, // the Barrow
  5: { what: 'crystals', colors: [0x86dcff, 0xb6a4ff, 0xa8f4ff] }, // the Frozen Deep
};
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const FLOOR = new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2);
const NEAR = 1.7; // tiles: a step this close lights a cluster up
const FADE = 2.6; // s for it to settle back

function hash(x, z, salt) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(salt | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

let poolMap = null;
/** The light a cluster casts on the floor round it. */
function pool() {
  if (poolMap) return poolMap;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.8)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.3)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  poolMap = new THREE.CanvasTexture(c);
  return poolMap;
}

/** A cluster of mushrooms: thin stems, domed caps glowing underneath. */
function caps(color, r) {
  const g = new THREE.Group();
  const stem = new THREE.MeshStandardMaterial({ color: 0xd8e8d0, emissive: color, emissiveIntensity: 0.25, roughness: 0.8 });
  const cap = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.55), emissive: color, emissiveIntensity: 0.9, roughness: 0.5 });
  const n = 3 + Math.floor(r(1) * 3);
  for (let i = 0; i < n; i++) {
    const h = 0.08 + r(i + 2) * 0.15;
    const w = 0.045 + r(i + 9) * 0.05;
    const x = (r(i + 20) - 0.5) * 0.3;
    const z = (r(i + 30) - 0.5) * 0.12;
    const s = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.22, w * 0.3, h, 6), stem);
    s.position.set(x, h / 2, z);
    const c = new THREE.Mesh(new THREE.SphereGeometry(w, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1), cap);
    c.position.set(x, h, z);
    c.rotation.set((r(i + 40) - 0.5) * 0.4, 0, (r(i + 50) - 0.5) * 0.4);
    g.add(s, c);
  }
  return g;
}

/** A cluster of ice crystals: long points leaning out from the wall. */
function crystals(color, r) {
  const g = new THREE.Group();
  const ice = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35), emissive: color, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.1, flatShading: true });
  const n = 3 + Math.floor(r(1) * 3);
  for (let i = 0; i < n; i++) {
    const h = 0.15 + r(i + 2) * 0.27;
    const w = 0.035 + r(i + 9) * 0.035;
    const c = new THREE.Mesh(new THREE.ConeGeometry(w, h, 5).translate(0, h / 2, 0), ice);
    c.position.set((r(i + 20) - 0.5) * 0.24, 0, (r(i + 30) - 0.5) * 0.1);
    c.rotation.set((r(i + 40) - 0.5) * 0.7 - 0.25, r(i + 60) * 3, (r(i + 50) - 0.5) * 0.7);
    g.add(c);
  }
  return g;
}

export class Glowcaps {
  /** `act`: the room's act (mood.js `actFor`); only the Barrow and the Frozen Deep grow them. */
  constructor(board, liftAt, act) {
    this.clusters = [];
    const kind = KINDS[act];
    if (!kind) return;
    const grid = board.grid;
    const taken = (x, z) => grid.isSolid(x, z) || grid.water?.has(key(x, z)) || grid.chasms?.has(key(x, z))
      || grid.props?.has(key(x, z)) || grid.chests?.has(key(x, z)) || grid.doors?.has(key(x, z));
    for (let z = 0; z < grid.height; z++) {
      for (let x = 0; x < grid.width; x++) {
        if (taken(x, z) || hash(x, z, 401) > 0.3) continue;
        const side = SIDES.find(([dx, dz]) => grid.isWall(x + dx, z + dz) && !grid.doors?.has(key(x + dx, z + dz)));
        if (!side) continue;
        const r = (i) => hash(x, z, 410 + i);
        const color = kind.colors[Math.floor(r(0) * kind.colors.length)];
        const g = kind.what === 'caps' ? caps(color, r) : crystals(color, r);
        mergeMeshes(g);
        // Against the wall, turned to face out of it, a little to one side.
        const along = (r(5) - 0.5) * 0.5;
        const at = { x: x + side[0] * 0.36 + side[1] * along, z: z + side[1] * 0.36 + side[0] * along };
        g.position.set(at.x, liftAt(x, z), at.z);
        g.rotation.y = Math.atan2(-side[0], -side[1]);
        const glow = new THREE.Mesh(FLOOR, new THREE.MeshBasicMaterial({ map: pool(), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
        glow.position.set(at.x - side[0] * 0.15, liftAt(x, z) + 0.012, at.z - side[1] * 0.15);
        glow.renderOrder = 1;
        glow.raycast = () => {};
        g.traverse((o) => { o.raycast = () => {}; });
        const cell = board.addToCell(x, z, g);
        board.group.add(g, glow);
        const mats = [];
        g.traverse((o) => { if (o.isMesh) mats.push({ m: o.material, base: o.material.emissiveIntensity }); });
        this.clusters.push({ x: at.x, z: at.z, cell, mats, glow, ph: r(7) * 10, lit: -1e9 });
      }
    }
  }

  /** A figure steps to `b`: the clusters near it light up. */
  step(b) {
    const now = performance.now() / 1000;
    for (const c of this.clusters) if (Math.hypot(c.x - b.x, c.z - b.z) < NEAR) c.lit = now;
  }

  tick(t) {
    if (!this.clusters.length) return;
    const still = calm();
    const now = performance.now() / 1000;
    for (const c of this.clusters) {
      const f = c.cell.f ?? 0; // the tile's fog: unseen, dark
      const breath = still ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.3 + c.ph);
      const boost = Math.max(0, 1 - (now - c.lit) / FADE);
      const k = (0.75 + breath * 0.3 + boost * boost * 1.8) * f;
      for (const { m, base } of c.mats) m.emissiveIntensity = base * k;
      c.glow.material.opacity = Math.min(1, (0.22 + breath * 0.08 + boost * 0.45) * f);
      c.glow.scale.setScalar(0.85 + boost * 0.45);
    }
  }
}
