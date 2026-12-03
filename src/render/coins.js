// Gold a slain monster spills (drawn only: the rules' gold is `goldFor` in game/shop.js, settled
// after the fight). A few coins spin out of the body, bounce and ring on the floor, and lie
// there till the fight is won, when they leap one by one to the nearest hero. Beasts, oozes and
// spirits carry none. Under `calm()` the coins just lie where it fell and fade out at the end.

import * as THREE from 'three';
import { tween, linear, calm, keepAwake } from './tween.js';
import { sfx } from '../audio/sfx.js';

// What carries no purse: rats and their swarms, spiders, wolves, the basilisk, the ochre jelly,
// gargoyles, spirits and the mephit (the cube gives up what it swallowed, so it keeps its coins).
const NO_GOLD = new Set(['r', 'c', 'k', 'O', 'z', 'j', 'a', 'e', 't', 'p', 'E']);
const MAX = 60; // coins on the floor at once
const FLOOR = 0.1; // the top of a floor tile

const GEO = new THREE.CylinderGeometry(0.07, 0.07, 0.018, 16);
GEO.userData.shared = true;
const GOLD = new THREE.MeshStandardMaterial({
  color: 0xd9a93c, metalness: 0.7, roughness: 0.42, emissive: 0x3a2404, emissiveIntensity: 0.12,
});

/** How many coins a monster spills: more for the worth more (its XP), none for a beast. */
export function coinsFor(unit) {
  if (!unit || unit.team !== 'monsters' || unit.servant || unit.summoned || NO_GOLD.has(unit.code)) return 0;
  const xp = unit.xp ?? 25;
  return Math.max(1, Math.min(7, Math.round(Math.log2(xp / 25)) + 1));
}

/** One coin's ring as it lands: a bright ping over a shorter one, a little different each time. */
function clink(delay = 0, soft = 1) {
  sfx.play((t) => {
    const f = 2400 + Math.random() * 900;
    sfx.tone(t, { type: 'sine', freq: f, dur: 0.12, gain: 0.05 * soft });
    sfx.tone(t + 0.004, { type: 'triangle', freq: f * 1.5, dur: 0.06, gain: 0.025 * soft });
    sfx.click(t, 6000, 0.05 * soft);
  }, delay);
}

export class Coins {
  constructor(board, liftAt) {
    this.board = board;
    this.liftAt = liftAt;
    this.list = []; // { mesh, x, z, cell }
  }

  /** `n` coins out of whoever fell at (x, z). */
  spill(x, z, n) {
    if (!n) return;
    const still = calm();
    for (let i = 0; i < n && this.list.length < MAX; i++) {
      const mesh = new THREE.Mesh(GEO, GOLD);
      mesh.raycast = () => {};
      mesh.castShadow = false;
      const ang = (i / n) * Math.PI * 2 + Math.random() * 0.9;
      const far = 0.18 + Math.random() * 0.3;
      const to = { x: x + Math.cos(ang) * far, z: z + Math.sin(ang) * far };
      const ground = this.liftAt(x, z) + FLOOR + 0.009; // lying on the tile
      const rest = new THREE.Euler((Math.random() - 0.5) * 0.12, Math.random() * Math.PI, (Math.random() - 0.5) * 0.12);
      this.board.group.add(mesh);
      const cell = this.board.addToCell(Math.round(x), Math.round(z), mesh);
      const coin = { mesh, x: to.x, z: to.z, cell };
      this.list.push(coin);
      if (still) {
        mesh.position.set(to.x, ground, to.z);
        mesh.rotation.copy(rest);
        continue;
      }
      // Up out of the body, then two bounces, each lower, spinning on its edge till it settles.
      const delay = i * 55;
      const h0 = 0.55 + Math.random() * 0.25;
      const spin = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 6);
      mesh.position.set(x, ground + h0, z);
      mesh.visible = false;
      setTimeout(() => {
        mesh.visible = true;
        let rang = 0;
        tween(820, (t) => {
          // three arcs: 0-0.5 the fall, 0.5-0.78 a bounce, 0.78-1 a smaller one
          let y;
          if (t < 0.5) {
            const u = t / 0.5;
            y = h0 * (1 - u * u) + Math.sin(u * Math.PI) * 0.25;
          } else if (t < 0.78) {
            const u = (t - 0.5) / 0.28;
            y = Math.sin(u * Math.PI) * 0.14;
          } else {
            const u = (t - 0.78) / 0.22;
            y = Math.sin(u * Math.PI) * 0.045;
          }
          const along = Math.min(1, t * 1.25);
          mesh.position.set(x + (to.x - x) * along, ground + y, z + (to.z - z) * along);
          const wob = (1 - t) ** 2;
          mesh.rotation.set(rest.x + Math.sin(t * spin) * 1.2 * wob, rest.y + t * spin * 0.4, rest.z + Math.cos(t * spin) * 1.2 * wob);
          const ring = t >= 0.5 ? (t >= 0.78 ? 2 : 1) : 0;
          if (ring > rang) {
            rang = ring;
            if (i < 3) clink(0, ring === 1 ? 1 : 0.5);
          }
        }, linear).then(() => mesh.rotation.copy(rest));
      }, delay);
      keepAwake(delay + 900);
    }
  }

  /**
   * The fight is won: each coin leaps to the nearest of `heroes` ({ x, z }), one after another,
   * with a ring as it reaches them. Resolves once they all have.
   */
  gather(heroes) {
    const coins = this.list.splice(0);
    if (!coins.length) return Promise.resolve(0);
    if (!heroes.length || calm()) {
      for (const c of coins) this.drop(c);
      return Promise.resolve(coins.length);
    }
    const gap = Math.max(25, Math.min(70, 1400 / coins.length));
    const all = coins.map((c, i) => new Promise((resolve) => {
      const near = heroes.reduce((a, h) => (Math.hypot(h.x - c.x, h.z - c.z) < Math.hypot(a.x - c.x, a.z - c.z) ? h : a));
      const from = c.mesh.position.clone();
      const to = new THREE.Vector3(near.x, this.liftAt(near.x, near.z) + 0.75, near.z);
      const arc = 0.6 + from.distanceTo(to) * 0.18;
      setTimeout(() => {
        tween(520, (t) => {
          const e = t * t * (3 - 2 * t);
          c.mesh.position.lerpVectors(from, to, e);
          c.mesh.position.y += Math.sin(t * Math.PI) * arc;
          c.mesh.rotation.x += 0.35;
          c.mesh.scale.setScalar(t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2);
        }, linear).then(() => {
          if (i % 2 === 0) clink(0, 0.8);
          this.drop(c);
          resolve();
        });
      }, i * gap);
    }));
    keepAwake(coins.length * gap + 600);
    return Promise.all(all).then(() => coins.length);
  }

  /** Takes a coin off the board. */
  drop(c) {
    c.mesh.parent?.remove(c.mesh);
    c.mesh.material.dispose(); // its own, cloned in addToCell
    c.cell.objects = c.cell.objects.filter((o) => o !== c.mesh);
    c.cell.mats = c.cell.mats.filter((m) => m.m !== c.mesh.material);
  }

  /** How many lie on the floor. */
  get count() { return this.list.length; }
}
