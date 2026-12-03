// Small lights that point at things (drawn only). `Sparkle`: now and then a closed chest or a
// coin lying on the floor catches the torchlight, one twinkle at a time, so treasure in sight is
// easy to find. `xpWisps`: a felled monster's last light drifts into the hero who felled it.
// Both skip under `calm()` (a twinkle or a drifting mote is motion), and only show in sight.

import * as THREE from 'three';
import { key } from '../game/grid.js';
import { tween, linear, calm, keepAwake } from './tween.js';
import { star } from './effects.js';

const EVERY = [3200, 6200]; // ms between twinkles
const TWINKLE = 760;

const sparkMat = (color) => new THREE.SpriteMaterial({
  map: star(), color, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
});

export class Sparkle {
  constructor(board, liftAt) {
    this.board = board;
    this.liftAt = liftAt;
    this.next = performance.now() + 2500;
    this.busy = false;
  }

  /** Where treasure lies in full sight: closed chests, then coins. */
  spots() {
    const seen = (x, z) => (this.board.cells.get(key(Math.round(x), Math.round(z)))?.f ?? 0) > 0.9;
    const out = [];
    for (const c of this.board.chests.values()) {
      if (c.opened || !c.g.parent) continue;
      const { x, z } = c.g.position;
      if (seen(x, z)) out.push({ x: x + (Math.random() - 0.5) * 0.3, y: this.liftAt(x, z) + 0.42, z: z + (Math.random() - 0.5) * 0.2, big: true });
    }
    for (const c of this.board.coins?.list ?? []) {
      const p = c.mesh.position;
      if (c.mesh.visible && seen(p.x, p.z)) out.push({ x: p.x, y: p.y + 0.03, z: p.z, big: false });
    }
    return out;
  }

  /** Called each frame from the board's tick. */
  tick(now) {
    if (this.busy || now < this.next) return;
    this.next = now + EVERY[0] + Math.random() * (EVERY[1] - EVERY[0]);
    if (calm()) return;
    const spots = this.spots();
    if (!spots.length) return;
    this.twinkle(spots[Math.floor(Math.random() * spots.length)]);
  }

  twinkle({ x, y, z, big }) {
    this.busy = true;
    const s = new THREE.Sprite(sparkMat(0xfff0c0));
    s.position.set(x, y, z);
    s.renderOrder = 6;
    this.board.stage.scene.add(s);
    const size = big ? 0.42 : 0.24;
    const spin = (Math.random() < 0.5 ? -1 : 1) * 1.6;
    keepAwake(TWINKLE + 60);
    tween(TWINKLE, (t) => {
      const k = Math.sin(t * Math.PI) ** 2;
      s.scale.setScalar(size * (0.3 + k));
      s.material.opacity = k;
      s.material.rotation = t * spin;
    }, linear).then(() => {
      s.removeFromParent();
      s.material.dispose();
      this.busy = false;
    });
  }
}

/**
 * Motes of light out of a felled foe at `from` ({ x, y, z }) that curve into `to` (an Object3D,
 * followed as it moves) and flare there. Resolves once they've all arrived.
 */
export function xpWisps(scene, from, to, { count = 7, color = 0xffe7a0 } = {}) {
  if (calm() || !to) return Promise.resolve();
  const parts = [];
  for (let i = 0; i < count; i++) {
    const s = new THREE.Sprite(sparkMat(color));
    s.renderOrder = 6;
    const a = (i / count) * Math.PI * 2 + Math.random();
    s.userData = {
      side: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.5 + Math.random() * 0.4),
      lift: 0.6 + Math.random() * 0.7, delay: i * 0.06 + Math.random() * 0.05, k: 0.2 + Math.random() * 0.1,
    };
    scene.add(s);
    parts.push(s);
  }
  const start = new THREE.Vector3(from.x, from.y ?? 0.7, from.z);
  const end = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const p = new THREE.Vector3();
  const ms = 1150;
  keepAwake(ms + 300);
  let flared = false;
  return tween(ms, (t) => {
    end.copy(to.position).setY(to.position.y + 0.85);
    for (const s of parts) {
      const { side, lift, delay, k } = s.userData;
      const u = Math.max(0, Math.min(1, (t - delay) / (1 - 0.45)));
      const e = u * u * (3 - 2 * u);
      // up and out of the body, then a curve into the hero (a quadratic Bézier)
      mid.copy(start).add(side).setY(start.y + lift);
      p.copy(start).multiplyScalar((1 - e) ** 2).addScaledVector(mid, 2 * (1 - e) * e).addScaledVector(end, e * e);
      s.position.copy(p);
      s.material.opacity = u <= 0 ? 0 : Math.min(1, u * 4) * (u > 0.92 ? (1 - u) / 0.08 : 1);
      s.scale.setScalar(k * (1 + Math.sin(u * Math.PI * 6) * 0.25));
    }
    if (!flared && t > 0.82) {
      flared = true;
      flare(scene, end.clone(), color);
    }
  }, linear).then(() => {
    for (const s of parts) {
      s.removeFromParent();
      s.material.dispose();
    }
  });
}

/** A soft bloom where the wisps arrive. */
function flare(scene, at, color) {
  const s = new THREE.Sprite(sparkMat(color));
  s.position.copy(at);
  s.renderOrder = 6;
  scene.add(s);
  tween(420, (t) => {
    s.scale.setScalar(0.3 + t * 0.7);
    s.material.opacity = 0.9 * (1 - t);
  }, linear).then(() => {
    s.removeFromParent();
    s.material.dispose();
  });
}
