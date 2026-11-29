// Eyes in the dark, drawn only: a foe heard out of sight (the rings of `board.heard`, set from
// `heard` in main.js) shows a faint pair of glowing eyes in the fog over its tile. Undead glow
// pale blue, beasts amber and the rest a dull red; the oozes and the mimic have none. The eyes
// blink now and then and breathe a little; reduced motion keeps them still. They aren't in a
// fog cell, so the fog never dims them: they're the one thing seen there.

import * as THREE from 'three';
import { calm } from './tween.js';

const UNDEAD = 0x9cc8ff;
const BEAST = 0xffa634;
const OTHER = 0xff5530;
const BEASTS = new Set(['r', 'k', 'z', 'c', 'O']); // giant rat, giant spider, basilisk, swarm of rats, winter wolf
const FROST = 0x8fe8ff; // the white dragons' and the mephit's eyes
const ICY = new Set(['E', 'G', 'V']);
const NONE = new Set(['j', 'i', 'm']); // the oozes and the mimic
const LOW = new Set(['r', 'c', 'g', 'Y', 'k']); // small or low to the ground
const HIGH = new Set(['v', 'l', 'x', 'V']); // the minotaur, the mummy lord, the fallen knight, Skarnvald

/** How a heard foe's eyes look ({ color, y, size }), or null for one with none. */
export function eyesOf(u) {
  if (!u?.code || NONE.has(u.code)) return null;
  const color = u.undead ? UNDEAD : ICY.has(u.code) ? FROST : BEASTS.has(u.code) ? BEAST : OTHER;
  const y = u.huge || HIGH.has(u.code) ? 1.45 : LOW.has(u.code) ? 0.4 : 0.92;
  return { color, y, size: LOW.has(u.code) ? 0.75 : u.huge ? 1.3 : 1 };
}

let map = null;
/** Two almond eyes, white (the sprite's colour tints them), soft at the edges. */
function eyesMap() {
  if (map) return map;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 48;
  const g = c.getContext('2d');
  for (const x of [40, 88]) {
    const halo = g.createRadialGradient(x, 24, 0, x, 24, 22);
    halo.addColorStop(0, 'rgba(255,255,255,0.6)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = halo;
    g.fillRect(x - 24, 0, 48, 48);
    g.fillStyle = 'rgba(255,255,255,1)';
    g.beginPath();
    g.ellipse(x, 24, 11, 5.5, x < 64 ? 0.18 : -0.18, 0, Math.PI * 2); // slanted a little, inward
    g.fill();
  }
  map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export class Eyes {
  /** `liftAt(x, z)`: a tile's floor height. */
  constructor(group, liftAt) {
    this.group = group;
    this.liftAt = liftAt;
    this.pairs = []; // { sprite, seed, next, size }
  }

  /** The heard foes: `{ x, z, code, undead, huge }` each. */
  set(list) {
    for (const p of this.pairs) {
      this.group.remove(p.sprite);
      p.sprite.material.dispose();
    }
    this.pairs = [];
    for (const t of list) {
      const look = eyesOf(t);
      if (!look) continue;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: eyesMap(), color: look.color, transparent: true, opacity: 1, depthWrite: false, toneMapped: false, fog: false,
      }));
      sprite.scale.set(0.46 * look.size, 0.17 * look.size, 1);
      sprite.position.set(t.x, this.liftAt(t.x, t.z) + look.y, t.z);
      sprite.renderOrder = 4;
      this.group.add(sprite);
      this.pairs.push({ sprite, seed: Math.random() * 10, next: 1.5 + Math.random() * 3, size: look.size, blink: -1 });
    }
  }

  tick(t) {
    if (!this.pairs.length) return;
    const still = calm();
    for (const p of this.pairs) {
      let open = 1;
      if (!still) {
        if (p.blink < 0 && t > (p.start ??= t) + p.next) p.blink = t;
        if (p.blink >= 0) {
          const b = (t - p.blink) / 0.16; // shut and open again in about a sixth of a second
          if (b >= 1) {
            p.blink = -1;
            p.start = t;
            p.next = 2.5 + Math.random() * 4;
          } else open = Math.max(0.08, Math.abs(1 - 2 * b));
        }
      }
      p.sprite.scale.y = 0.17 * p.size * open;
      p.sprite.material.opacity = still ? 1 : 0.82 + 0.18 * Math.sin(t * 1.7 + p.seed);
    }
  }
}
