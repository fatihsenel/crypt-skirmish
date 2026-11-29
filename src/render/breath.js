// Breath in the cold, drawn only: in the first act's crypts and on ground an Ice Storm froze,
// a living figure breathes out a small puff of mist every few seconds, quicker and heavier
// when it's walking or hurt. The dead, the undead, the gargoyle, the oozes and the mimic don't
// breathe. The board says where it's cold (`setCold`, from `Board`); each figure keeps its own
// rhythm (`breathe`, from `UnitView.animate`). The puffs drift, so reduced motion has none.

import * as THREE from 'three';
import { calm, keepAwake } from './tween.js';

const NONE = new Set(['a', 'j', 'i', 'm']); // the gargoyle, the oozes, the mimic
const LIFE = 1.5; // seconds a puff lasts
const MAX = 48;

/** Whether a unit breathes at all. */
export const breathes = (u) => !!u && !u.undead && !NONE.has(u.code);

/** Seconds to the next breath: about 3 at rest, quicker walking, quicker still badly hurt. */
export function breathGap(walking, hurt) {
  return (walking ? 1.7 : 3) * (hurt === 2 ? 0.6 : hurt ? 0.8 : 1);
}

let coldAt = () => 0;
/** Where it's cold, `(x, z) => 0..1`; null for nowhere. */
export function setCold(fn) {
  coldAt = fn ?? (() => 0);
}
/** Forget `fn` if it's still the one in use (an old board going away after a new one came). */
export function dropCold(fn) {
  if (coldAt === fn) coldAt = () => 0;
}

let map = null;
function puffMap() {
  if (map) return map;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.4)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  map = new THREE.CanvasTexture(c);
  return map;
}

const eye = new THREE.Vector3();
const puffs = []; // { sprite, age, vx, vy, vz, size }
let host = null;  // the scene the puffs are in, and its ticker
function ensure(stage) {
  if (host?.scene === stage.scene) return;
  const tick = (t, dt) => {
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      if (p.age < 0) continue; // still to come out
      const f = p.age / LIFE;
      if (f >= 1 || calm()) {
        stage.scene.remove(p.sprite);
        p.sprite.material.dispose();
        puffs.splice(i, 1);
        continue;
      }
      const slow = Math.exp(-p.age * 2.2); // a breath slows as it spreads
      p.sprite.position.x += p.vx * slow * dt;
      p.sprite.position.y += (p.vy * slow + 0.05) * dt;
      p.sprite.position.z += p.vz * slow * dt;
      p.sprite.scale.setScalar(p.size * (0.5 + 1.6 * Math.sqrt(f)));
      p.sprite.material.opacity = p.peak * (f < 0.12 ? f / 0.12 : (1 - f) ** 1.6);
    }
  };
  host = { scene: stage.scene, tick };
  stage.tickers.add(tick);
}

/**
 * One figure's breathing, each frame: `state` is its own `{ next }`. `mouth` is a world point
 * and `facing` the figure's yaw. Returns whether it breathed out.
 */
export function breathe(stage, state, { mouth, facing, walking, hurt, dt }) {
  if (calm()) return false;
  const cold = coldAt(mouth.x, mouth.z);
  if (cold <= 0) {
    state.next = 0.5 + Math.random() * 2;
    return false;
  }
  state.next = (state.next ?? Math.random() * 3) - dt;
  if (state.next > 0) return false;
  state.next = breathGap(walking, hurt) * (0.8 + Math.random() * 0.4);
  ensure(stage);
  const heavy = hurt || walking ? 1.3 : 1;
  // Brought a little toward the camera, so the big heads don't hide it.
  const toEye = stage.camera.getWorldDirection(eye).multiplyScalar(-0.45);
  const fx = Math.sin(facing);
  const fz = Math.cos(facing);
  for (let i = 0; i < 3 && puffs.length < MAX; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: puffMap(), color: 0xeef4fb, transparent: true, opacity: 0, depthWrite: false, fog: false,
    }));
    sprite.position.set(mouth.x + toEye.x, mouth.y + toEye.y, mouth.z + toEye.z);
    sprite.renderOrder = 2;
    stage.scene.add(sprite);
    const speed = (0.6 + i * 0.18) * heavy;
    const spread = (Math.random() - 0.5) * 0.25;
    puffs.push({
      sprite, age: -i * 0.07, // the three follow one another out
      vx: (fx + -fz * spread) * speed, vy: -0.02, vz: (fz + fx * spread) * speed,
      size: (0.3 + i * 0.1) * heavy, peak: 0.85 * Math.min(1, cold) * (heavy > 1 ? 1.15 : 1),
    });
  }
  keepAwake(LIFE * 1000);
  return true;
}
