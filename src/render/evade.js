// How a miss looks (drawn only; the rules just missed). Heavy armour (AC 17 and up) takes the
// blow: sparks off the plate and a clank. A figure with a blade in hand parries a blow in reach:
// steel rings on steel between them. Anyone else sidesteps it and comes back. Under `calm()`
// nobody moves and no sparks fly; the sound and the word still say which it was.

import * as THREE from 'three';
import { tween, linear, calm, keepAwake } from './tween.js';
import { burstFx } from './effects.js';
import { sfx } from '../audio/sfx.js';

export const BLOCK_AC = 17;

/** Which way a miss is shown: 'block', 'parry' or 'dodge'. */
export function evasionOf(target, { melee, blade }) {
  if ((target.ac ?? 0) >= BLOCK_AC) return 'block';
  if (melee && blade) return 'parry';
  return 'dodge';
}

export const EVADE_WORD = { block: 'Blocked', parry: 'Parried', dodge: 'Dodged' };

function clank(kind) {
  if (kind !== 'dodge' && sfx.sample(kind)) return;
  sfx.play((t) => {
    if (kind === 'dodge') {
      sfx.noise(t, { dur: 0.16, filter: 'bandpass', freq: 900, freqEnd: 400, q: 0.8, gain: 0.12 }); // cloth and feet
      return;
    }
    const f = kind === 'parry' ? 1900 + Math.random() * 300 : 950 + Math.random() * 200;
    sfx.tone(t, { type: 'triangle', freq: f, freqEnd: f * 0.96, dur: kind === 'parry' ? 0.45 : 0.22, gain: 0.07 });
    sfx.tone(t, { type: 'sine', freq: f * 2.7, dur: 0.18, gain: 0.03 });
    sfx.noise(t, { dur: 0.05, filter: 'highpass', freq: 3000, gain: 0.12 });
  });
}

/**
 * The miss on `view` (a UnitView) from `from` (the attacker's position, a Vector3 or { x, z }).
 * `kind` is from evasionOf.
 */
export function evade(view, from, kind, scene) {
  clank(kind);
  if (calm() || !view?.figure) return;
  const at = view.group.position;
  const dir = new THREE.Vector3(at.x - from.x, 0, at.z - from.z);
  if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0);
  dir.normalize();
  const fig = view.figure;
  const base = { x: fig.position.x, z: fig.position.z };
  keepAwake(500);
  if (kind === 'dodge') {
    // A step aside (left or right of the blow) and back, leaning away from it.
    const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(Math.random() < 0.5 ? -0.24 : 0.24);
    tween(420, (t) => {
      const k = Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) * (1 - Math.max(0, t - 0.45) / 0.55);
      fig.position.x = base.x + side.x * k - dir.x * 0.04 * k;
      fig.position.z = base.z + side.z * k - dir.z * 0.04 * k;
    }, linear).then(() => { fig.position.x = base.x; fig.position.z = base.z; });
    return;
  }
  // Block or parry: sparks where the blow met, a little toward the attacker, and a small jolt back.
  const y = at.y + (kind === 'parry' ? 0.7 : 0.55);
  const meet = { x: at.x - dir.x * (kind === 'parry' ? 0.38 : 0.26), z: at.z - dir.z * (kind === 'parry' ? 0.38 : 0.26) };
  burstFx(scene, meet, {
    colors: [0xfff1c4, 0xffc85a, 0xff9a30], count: kind === 'parry' ? 16 : 11, speed: 2.4, size: 0.04, y,
    glowing: true, dir: { x: -dir.x, z: -dir.z }, life: 420,
  });
  const push = kind === 'block' ? 0.07 : 0.05;
  tween(260, (t) => {
    const k = Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) * (1 - t) ** 1.4;
    fig.position.x = base.x + dir.x * push * k;
    fig.position.z = base.z + dir.z * push * k;
  }, linear).then(() => { fig.position.x = base.x; fig.position.z = base.z; });
}
