// Conditions shown on the figure itself, drawn only: green bubbles off a poisoned figure, small
// flames on a burning one, frost glinting round a paralysed one (its pose held), stars circling a
// stunned one's head, a sigil in the spell's school colour turning at a concentrating caster's
// feet (it flickers when a blow tests it and shatters when it breaks) and a shimmer when a Shield
// goes up. Lasting help is a ring of runes circling the figure: gold for Shield of Faith, rose round
// the head for Bardic Inspiration, pale violet for Death Ward, white at the feet for a blessing.
// The tags over the name still say what each is. Reduced motion keeps them still.

import * as THREE from 'three';
import { calm } from './tween.js';
import { runes, schoolColor } from './glyphs.js';

let bubbleMap = null;
/** A bubble: a thin bright rim and a glint. */
function bubble() {
  if (bubbleMap) return bubbleMap;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(16, 16, 12, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.25)';
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath();
  g.arc(11, 11, 3, 0, Math.PI * 2);
  g.fill();
  bubbleMap = new THREE.CanvasTexture(c);
  return bubbleMap;
}

let flameMap = null;
/** A small flame: a teardrop, yellow at its root, orange at its edge. */
function flame() {
  if (flameMap) return flameMap;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 48;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 34, 1, 16, 30, 16);
  grad.addColorStop(0, 'rgba(255,240,170,1)');
  grad.addColorStop(0.45, 'rgba(255,150,40,0.95)');
  grad.addColorStop(1, 'rgba(220,60,10,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(16, 2);
  g.bezierCurveTo(22, 16, 29, 24, 29, 33);
  g.arc(16, 33, 13, 0, Math.PI);
  g.bezierCurveTo(3, 24, 10, 16, 16, 2);
  g.fill();
  flameMap = new THREE.CanvasTexture(c);
  return flameMap;
}

let starMap = null;
/** A four-pointed star (frost glints, a stunned figure's stars). */
function star() {
  if (starMap) return starMap;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,1)';
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? 4 : 15;
    g.lineTo(16 + Math.cos(a) * r, 16 + Math.sin(a) * r);
  }
  g.fill();
  starMap = new THREE.CanvasTexture(c);
  return starMap;
}

let sigilMap = null;
/** Concentration's sigil: two rings with runes between them round a six-pointed star, the middle clear. */
function sigil() {
  if (sigilMap) return sigilMap;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  g.strokeStyle = 'rgba(255,255,255,1)';
  g.shadowColor = 'rgba(255,255,255,0.9)';
  g.shadowBlur = 6;
  g.lineWidth = 5;
  g.beginPath();
  g.arc(0, 0, 120, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(0, 0, 92, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 48; i++) { // ticks round the outer ring
    const a = (i / 48) * Math.PI * 2;
    const r0 = i % 4 ? 114 : 108;
    g.beginPath();
    g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    g.lineTo(Math.cos(a) * 120, Math.sin(a) * 120);
    g.stroke();
  }
  const glyphs = runes();
  for (let i = 0; i < 8; i++) { // runes between the rings
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    g.save();
    g.rotate(a + Math.PI / 2);
    g.drawImage(glyphs[i % glyphs.length].image, -11, -117, 22, 22);
    g.restore();
  }
  g.lineWidth = 2;
  g.globalAlpha = 0.75;
  for (const turn of [0, Math.PI / 3]) { // the star, its points on the inner ring
    g.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = turn + (i / 3) * Math.PI * 2 - Math.PI / 2;
      g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 92, Math.sin(a) * 92);
    }
    g.stroke();
  }
  g.globalCompositeOperation = 'destination-out'; // keep the middle clear for the figure's base
  g.globalAlpha = 1;
  g.shadowBlur = 0;
  g.beginPath();
  g.arc(0, 0, 40, 0, Math.PI * 2);
  g.fill();
  sigilMap = new THREE.CanvasTexture(c);
  return sigilMap;
}

/** Shards of a broken sigil, flat on the floor at first, thrown out and up. */
function shards(color, count = 12) {
  const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0.06, 0, -0.04, -0.04, 0, 0.05, -0.03, 0], 3));
  return Array.from({ length: count }, (_, i) => {
    const m = new THREE.Mesh(tri, new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    }));
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const r = 0.5 + Math.random() * 0.12;
    m.position.set(Math.cos(a) * r, 0.03, Math.sin(a) * r);
    m.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
    m.scale.setScalar(1 + Math.random() * 0.8);
    m.renderOrder = 2;
    m.userData = { v: new THREE.Vector3(Math.cos(a) * (0.9 + Math.random() * 0.7), 1.1 + Math.random() * 0.9, Math.sin(a) * (0.9 + Math.random() * 0.7)), spin: (Math.random() - 0.5) * 14 };
    return m;
  });
}

let ringMap = null;
/** A dashed ring for concentration. */
function dashes() {
  if (ringMap) return ringMap;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,1)';
  g.lineWidth = 5;
  g.lineCap = 'round';
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    g.beginPath();
    g.arc(64, 64, 56, a, a + (Math.PI * 2) / n * 0.55);
    g.stroke();
  }
  g.lineWidth = 1.5;
  g.globalAlpha = 0.6;
  g.beginPath();
  g.arc(64, 64, 47, 0, Math.PI * 2);
  g.stroke();
  ringMap = new THREE.CanvasTexture(c);
  return ringMap;
}

const sprite = (map, color, additive = true) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map, color, transparent: true, opacity: 0, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  s.renderOrder = 2;
  return s;
};

/**
 * A ring of `count` runes circling at `y` (a share of the figure's height), `r` out, turning at
 * `speed`, bobbing a little out of step; under reduced motion it holds still.
 */
const runeRing = ({ color, count, y, r, speed, size, glow = 0.8 }) => ({
  // Each rune is a glowing glyph over a soft halo of the same colour (both added, so they glow).
  make: () => Array.from({ length: count }, (_, i) => {
    const rune = sprite(runes()[i % runes().length], color);
    const halo = sprite(soft(), color);
    rune.material.fog = halo.material.fog = false;
    halo.renderOrder = 1;
    return [Object.assign(halo, { userData: { a: (i / count) * Math.PI * 2, ph: i * 1.7, halo: true } }),
      Object.assign(rune, { userData: { a: (i / count) * Math.PI * 2, ph: i * 1.7 } })];
  }).flat(),
  move(parts, t, h, k, still) {
    for (const s of parts) {
      const a = s.userData.a + (still ? 0 : t * speed);
      const bob = still ? 0 : Math.sin(t * 1.6 + s.userData.ph) * 0.035;
      s.position.set(Math.cos(a) * r, h * y + bob, Math.sin(a) * r);
      s.scale.setScalar(s.userData.halo ? size * 2.4 : size * 1.3);
      // brighter as it passes in front, a slow breath while it lasts
      const front = 0.75 + 0.25 * Math.sin(a);
      const breath = still ? 0.9 : 0.8 + 0.2 * Math.sin(t * 2.2 + s.userData.ph);
      s.material.opacity = k * glow * front * breath * (s.userData.halo ? 0.6 : 1);
    }
  },
});

let softMap = null;
/** A soft round glow. */
function soft() {
  if (softMap) return softMap;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.3)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  softMap = new THREE.CanvasTexture(c);
  return softMap;
}

/** Each kind: how to make its parts and how to move them (`k` 0..1 how far it has faded in). */
const KINDS = {
  faith: runeRing({ color: 0xffa020, count: 6, y: 0.5, r: 0.46, speed: 0.7, size: 0.26, glow: 1 }), // Shield of Faith
  inspired: runeRing({ color: 0xff50b0, count: 4, y: 1.0, r: 0.34, speed: -1.3, size: 0.2, glow: 1 }), // Bardic Inspiration
  ward: runeRing({ color: 0x9a70ff, count: 4, y: 0.7, r: 0.42, speed: -0.45, size: 0.22, glow: 1 }), // Death Ward
  blessed: runeRing({ color: 0xffe080, count: 5, y: 0.14, r: 0.44, speed: 0.9, size: 0.2, glow: 1 }), // a blessing
  poisoned: {
    make: () => Array.from({ length: 6 }, (_, i) => Object.assign(sprite(bubble(), 0x8ee05a, false), { userData: { ph: i / 6, a: (i / 6) * Math.PI * 2 + Math.random() * 0.5, r: 0.3 + Math.random() * 0.1 } })),
    move(parts, t, h, k, still) {
      for (const s of parts) {
        const { ph, a, r } = s.userData;
        const p = still ? 0.5 : (t * 0.45 + ph) % 1;
        s.position.set(Math.cos(a) * r, 0.25 + p * h * 0.8, Math.sin(a) * r);
        s.scale.setScalar(0.12 + p * 0.07);
        s.material.opacity = k * 0.95 * Math.sin(Math.PI * p);
      }
    },
  },
  burning: {
    make: () => Array.from({ length: 10 }, (_, i) => Object.assign(sprite(flame(), i % 2 ? 0xffd0a0 : 0xffffff, false), { userData: { ph: i / 10, a: (i / 10) * Math.PI * 2, r: 0.26 + Math.random() * 0.08 } })),
    move(parts, t, h, k, still) {
      for (const s of parts) {
        const { ph, a, r } = s.userData;
        const p = still ? 0.35 : (t * 1.4 + ph) % 1;
        s.position.set(Math.cos(a + t * 0.6) * r * (1 - p * 0.5), 0.15 + p * h * 0.75, Math.sin(a + t * 0.6) * r * (1 - p * 0.5));
        s.scale.set(0.24 * (1 - p * 0.55), 0.38 * (1 - p * 0.45), 1);
        s.material.opacity = k * 0.9 * Math.sin(Math.PI * Math.min(1, p * 1.3));
      }
    },
  },
  frozen: {
    make: () => Array.from({ length: 7 }, (_, i) => Object.assign(sprite(star(), 0xbfe4ff), { userData: { ph: i * 0.9, a: (i / 7) * Math.PI * 2, y: 0.2 + (i % 4) * 0.18, r: 0.32 + (i % 3) * 0.05 } })),
    move(parts, t, h, k, still) {
      for (const s of parts) {
        const { ph, a, y, r } = s.userData;
        s.position.set(Math.cos(a) * r, y * h * 1.1, Math.sin(a) * r);
        const tw = still ? 0.7 : Math.max(0, Math.sin(t * 2.2 + ph));
        s.scale.setScalar(0.08 + 0.07 * tw);
        s.material.opacity = k * (0.25 + 0.5 * tw);
      }
    },
  },
  stunned: {
    make: () => Array.from({ length: 3 }, (_, i) => Object.assign(sprite(star(), 0xffd84a, false), { userData: { a: (i / 3) * Math.PI * 2 } })),
    move(parts, t, h, k, still) {
      for (const s of parts) {
        const a = s.userData.a + (still ? 0 : t * 3);
        s.position.set(Math.cos(a) * 0.26, h + 0.22 + Math.sin(a * 2) * 0.03, Math.sin(a) * 0.26);
        s.scale.setScalar(0.17);
        s.material.opacity = k * 0.95;
      }
    },
  },
  blinded: { // rules 13, a Lantern Burst: pale sparks drifting round its eyes
    make: () => Array.from({ length: 5 }, (_, i) => Object.assign(sprite(star(), 0xfff2c0, false), { userData: { a: (i / 5) * Math.PI * 2, ph: i * 1.3 } })),
    move(parts, t, h, k, still) {
      for (const s of parts) {
        const a = s.userData.a + (still ? 0 : t * 1.2);
        s.position.set(Math.cos(a) * 0.2, h * 0.92 + (still ? 0 : Math.sin(t * 2 + s.userData.ph) * 0.03), Math.sin(a) * 0.2);
        const tw = still ? 0.6 : Math.max(0, Math.sin(t * 3 + s.userData.ph));
        s.scale.setScalar(0.07 + 0.05 * tw);
        s.material.opacity = k * (0.3 + 0.55 * tw);
      }
    },
  },
  focus: { // the spell's id says the colour (`tint`); `jolt` flickers it, `shatter` breaks it
    make: (id) => {
      const flat = (map, size) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
          map, color: schoolColor(id), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
        }));
        m.renderOrder = 1;
        return m;
      };
      const outer = flat(sigil(), 1.45);
      outer.position.y = 0.016;
      const inner = flat(dashes(), 0.95);
      inner.position.y = 0.02;
      return [outer, inner];
    },
    tint: (parts, id) => { for (const p of parts) p.material.color.setHex(schoolColor(id)); },
    move([outer, inner], t, h, k, still) {
      outer.rotation.y = still ? 0 : t * 0.35;
      inner.rotation.y = still ? 0 : -t * 0.8;
      // A blow tests it: it stutters for a moment and swells, then steadies (`jolt`).
      const since = (performance.now() - (outer.userData.jolt ?? -1e4)) / 1000;
      const shake = since < 0.7 ? 1 - since / 0.7 : 0;
      const flick = shake ? 1 - shake * (0.5 + 0.5 * Math.sin(since * 70)) * 0.8 : 1;
      outer.scale.setScalar(1 + shake * 0.12);
      const base = still ? 0.7 : 0.6 + 0.12 * Math.sin(t * 2);
      outer.material.opacity = k * base * flick;
      inner.material.opacity = k * base * 0.7 * flick;
    },
  },
  shield: {
    make: () => {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), new THREE.MeshBasicMaterial({
        color: 0x8fd4ff, wireframe: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      m.userData.born = null;
      return [m];
    },
    move([m], t, h, k, still) {
      m.userData.born ??= t;
      const age = t - m.userData.born;
      m.position.y = h * 0.5;
      m.scale.set(1, h / 1.1 + 0.2, 1);
      // A flare as it goes up, then a faint shimmer while it lasts.
      const flare = still ? 0 : Math.max(0, 1 - age / 0.6);
      m.rotation.y = still ? 0 : t * 0.3;
      m.material.opacity = k * (0.06 + 0.3 * flare + (still ? 0 : 0.025 * Math.sin(t * 5)));
    },
  },
};

export class Auras {
  /** `parent` is what the parts hang on (the figure's `raise`); `height` the figure's. */
  constructor(parent, height) {
    this.parent = parent;
    this.height = height;
    this.live = new Map(); // kind -> { parts, k, want }
  }

  /** Which kinds are on now: { poisoned, burning, frozen, stunned, focus, shield, faith, inspired, ward, blessed }. */
  set(on) {
    for (const kind of Object.keys(KINDS)) {
      const want = !!on[kind];
      const a = this.live.get(kind);
      if (want && !a) {
        const parts = KINDS[kind].make(on[kind]);
        this.parent.add(...parts);
        this.live.set(kind, { parts, k: 0, want: true, value: on[kind] });
      } else if (a) {
        a.want = want;
        if (want && a.value !== on[kind]) {
          KINDS[kind].tint?.(a.parts, on[kind]);
          a.value = on[kind];
        }
      }
    }
  }

  /** A blow tested `kind` (concentration held): it flickers. */
  jolt(kind) {
    const a = this.live.get(kind);
    if (a) a.parts[0].userData.jolt = performance.now();
  }

  /** `kind` broke (concentration lost): it bursts into shards that fly and fade, or just fades under `calm()`. */
  shatter(kind) {
    const a = this.live.get(kind);
    if (!a) return false;
    if (calm()) {
      a.want = false;
      return true;
    }
    const color = a.parts[0].material.color.getHex();
    this.drop(a);
    this.live.delete(kind);
    const bits = shards(color);
    this.parent.add(...bits);
    this.bits = [...(this.bits ?? []), { bits, age: 0 }];
    return true;
  }

  get busy() {
    return this.live.size > 0 || !!this.bits?.length;
  }

  tick(t, dt, visible) {
    const still = calm();
    for (const [kind, a] of this.live) {
      a.k = Math.max(0, Math.min(1, a.k + (a.want && visible ? dt : -dt) * 4));
      if (!a.want && a.k <= 0) {
        this.drop(a);
        this.live.delete(kind);
        continue;
      }
      KINDS[kind].move(a.parts, t, this.height, a.k, still);
    }
    for (const b of this.bits ?? []) {
      b.age += dt;
      for (const m of b.bits) {
        const { v, spin } = m.userData;
        v.y -= dt * 4.5;
        m.position.addScaledVector(v, dt);
        if (m.position.y < 0.02) { m.position.y = 0.02; v.set(v.x * 0.5, 0, v.z * 0.5); }
        m.rotation.x += spin * dt * 0.6;
        m.rotation.z += spin * dt;
        m.material.opacity = Math.max(0, 1 - b.age / 0.75);
      }
    }
    for (const b of (this.bits ?? []).filter((x) => x.age >= 0.75)) {
      for (const m of b.bits) {
        m.removeFromParent();
        m.material.dispose();
      }
      b.bits[0]?.geometry.dispose();
    }
    if (this.bits) this.bits = this.bits.filter((x) => x.age < 0.75);
  }

  drop(a) {
    for (const p of a.parts) {
      p.removeFromParent();
      if (!p.isSprite) p.geometry.dispose(); // sprites share one geometry
      p.material.dispose();
    }
  }

  dispose() {
    for (const a of this.live.values()) this.drop(a);
    this.live.clear();
    for (const b of this.bits ?? []) for (const m of b.bits) m.removeFromParent();
    this.bits = [];
  }
}
