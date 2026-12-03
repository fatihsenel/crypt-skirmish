// Spell and ability effects: short-lived meshes animated with tweens.

import * as THREE from 'three';
import { tween, wait, easeOut, linear, calm, keepAwake } from './tween.js';
import { SpellLight } from './lights.js';
import { softGround } from './soft.js';

const glow = (color, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });

const geoCache = new Map();
const sharedGeo = (key, build) => {
  let g = geoCache.get(key);
  if (!g) {
    g = build();
    g.userData.shared = true;
    geoCache.set(key, g);
  }
  return g;
};
const sphereGeo = (r, w, h) => sharedGeo(`s:${r}:${w}:${h}`, () => new THREE.SphereGeometry(r, w, h));
const coneGeo = (r, h, s) => sharedGeo(`c:${r}:${h}:${s}`, () => new THREE.ConeGeometry(r, h, s));

function dispose(obj) {
  obj.traverse((o) => {
    if (!o.geometry?.userData?.shared) o.geometry?.dispose();
    if (!o.material?.userData?.shared) o.material?.dispose();
  });
}

/**
 * A flask lobbed in a high arc from one tile to another (a tossed potion, alchemist's fire),
 * turning as it flies. Resolves as it lands.
 */
export async function lobFx(scene, from, to, { color = 0xff5a6a, light = 0xff8090 } = {}) {
  const flask = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ color, roughness: 0.25, transparent: true, opacity: 0.9 }));
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.08, 8), new THREE.MeshStandardMaterial({ color: 0xd8c8a0, roughness: 0.6 }));
  neck.position.y = 0.11;
  flask.add(body, neck, new SpellLight(light, 2.5, 3, 1.5));
  const a = new THREE.Vector3(from.x, 0.95, from.z);
  const b = new THREE.Vector3(to.x, 0.55, to.z);
  const ctrl = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 1.2 + a.distanceTo(b) * 0.25, 0));
  const curve = new THREE.QuadraticBezierCurve3(a, ctrl, b);
  scene.add(flask);
  await tween(420 + a.distanceTo(b) * 60, (t) => {
    flask.position.copy(curve.getPoint(t));
    flask.rotation.z = t * Math.PI * 2.5;
  }, linear);
  scene.remove(flask);
  dispose(flask);
}

/** One Magic Missile dart curving from caster to target. `i` varies the arc. */
export async function missileFx(scene, from, to, i = 0, total = 3) {
  const dart = new THREE.Group();
  const core = new THREE.Mesh(sphereGeo(0.07, 10, 8), glow(0xe8d4ff));
  const halo = new THREE.Mesh(sphereGeo(0.16, 10, 8), glow(0x9b5cff, 0.45));
  dart.add(core, halo, new SpellLight(0xa070ff, 5, 4.5, 1.4));
  const a = new THREE.Vector3(from.x, 0.95, from.z);
  const b = new THREE.Vector3(to.x, 0.65, to.z);
  // Each dart bends out sideways in its own direction.
  const side = new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize();
  const spread = total > 1 ? (i / (total - 1) - 0.5) * 2 : 0;
  const ctrl = a.clone().lerp(b, 0.5).addScaledVector(side, spread * 1.3).add(new THREE.Vector3(0, 0.9, 0));
  const curve = new THREE.QuadraticBezierCurve3(a, ctrl, b);

  const trail = [];
  const trailGeo = sphereGeo(0.04, 6, 5);
  scene.add(dart);
  await tween(380 + a.distanceTo(b) * 25, (t) => {
    dart.position.copy(curve.getPoint(t));
    if (Math.random() < 0.7) {
      const p = new THREE.Mesh(trailGeo, glow(0xb48cff, 0.7));
      p.position.copy(dart.position);
      scene.add(p);
      trail.push(p);
    }
    for (const p of trail) {
      p.material.opacity *= 0.88;
      p.scale.multiplyScalar(0.93);
    }
  }, easeOut);
  scene.remove(dart);
  dispose(dart);
  // burst
  const burst = new THREE.Mesh(sphereGeo(0.2, 12, 10), glow(0xc9a8ff, 0.9));
  burst.position.copy(b);
  scene.add(burst);
  tween(260, (t) => {
    burst.scale.setScalar(1 + t * 2);
    burst.material.opacity = 0.9 * (1 - t);
    for (const p of trail) p.material.opacity *= 0.8;
  }).then(() => {
    scene.remove(burst, ...trail);
    dispose(burst);
    trail.forEach(dispose);
  });
}

/** Burning Hands: flames roll outward across the cone tiles. */
export async function coneFx(scene, origin, tiles, kind = 'fire') {
  const fear = kind === 'fear'; // Fear: the same cone in a dark violet
  const frost = kind === 'frost'; // a white dragon's breath: pale blue, low and rolling
  const group = new THREE.Group();
  scene.add(group);
  const light = new SpellLight(fear ? 0x9a5cff : frost ? 0x9fd8ff : 0xff7a1a, 0, 6, 1.4);
  const center = tiles.reduce((c, t) => c.add(new THREE.Vector3(t.x, 0, t.z)), new THREE.Vector3())
    .divideScalar(Math.max(1, tiles.length));
  light.position.set(center.x, 0.8, center.z);
  group.add(light);

  const flames = [];
  for (const t of tiles) {
    const d = Math.hypot(t.x - origin.x, t.z - origin.z);
    for (let k = 0; k < 4; k++) {
      const color = (fear ? [0xc9a6ff, 0x8a4fe0, 0x5a2aa8, 0x7a3fd0]
        : frost ? [0xbfe6ff, 0x6cb8f0, 0x4a98e0, 0x9fd4ff] : [0xffd36b, 0xff9a3c, 0xff5a1a, 0xff7a1a])[k];
      const m = new THREE.Mesh(frost ? sphereGeo(0.17, 8, 6) : coneGeo(0.16, 0.55, 7), glow(color, 0));
      m.position.set(t.x + (Math.random() - 0.5) * 0.6, 0.2, t.z + (Math.random() - 0.5) * 0.6);
      m.userData = { delay: d * 0.12 + Math.random() * 0.08, h: 0.6 + Math.random() * 0.7 };
      group.add(m);
      flames.push(m);
    }
  }
  await tween(900, (t) => {
    light.intensity = 9 * Math.sin(Math.min(1, t * 1.4) * Math.PI);
    for (const m of flames) {
      const lt = Math.min(1, Math.max(0, (t - m.userData.delay) / 0.55));
      const s = Math.sin(lt * Math.PI);
      if (frost) {
        m.scale.set(0.5 + s * 1.3, 0.4 + s * 0.7, 0.5 + s * 1.3);
        m.position.y = 0.12 + lt * 0.25;
      } else {
        m.scale.set(0.6 + s, m.userData.h * (0.3 + s * 1.4), 0.6 + s);
        m.position.y = 0.15 + lt * 0.5;
      }
      m.material.opacity = s * 0.85;
    }
  }, linear);
  scene.remove(group);
  dispose(group);
}

/** Silvery mist swirl used for Misty Step (at both ends). */
export async function mistFx(scene, at) {
  const group = new THREE.Group();
  group.position.set(at.x, 0, at.z);
  scene.add(group);
  const puffs = Array.from({ length: 22 }, () => {
    const m = new THREE.Mesh(sphereGeo(0.12, 8, 6), glow(0xcfd8ff, 0));
    const a = Math.random() * Math.PI * 2;
    m.userData = { a, r: 0.15 + Math.random() * 0.25, y: Math.random() * 0.9, spin: 2 + Math.random() * 2 };
    group.add(m);
    return m;
  });
  await tween(800, (t) => {
    for (const m of puffs) {
      const { a, r, y, spin } = m.userData;
      const ang = a + t * spin;
      const rr = r + t * 0.45;
      m.position.set(Math.cos(ang) * rr, 0.1 + y + t * 0.4, Math.sin(ang) * rr);
      m.scale.setScalar(1 + t * 1.6);
      m.material.opacity = Math.sin(t * Math.PI) * 0.45;
    }
  }, linear);
  scene.remove(group);
  dispose(group);
}

/** Shield: a shimmering dome that flashes up around the unit. */
export async function shieldFx(scene, at) {
  const dome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.6, 1),
    new THREE.MeshBasicMaterial({ color: 0x8fd0ff, wireframe: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  const fill = new THREE.Mesh(new THREE.SphereGeometry(0.58, 20, 14), softGround(glow(0x5aa8ff, 0), 0, 0.2));
  dome.add(fill);
  dome.position.set(at.x, 0.55, at.z);
  scene.add(dome);
  await tween(650, (t) => {
    const s = t < 0.25 ? t / 0.25 : 1;
    dome.scale.setScalar(0.6 + s * 0.45);
    dome.rotation.y = t * 1.5;
    const o = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75;
    dome.material.opacity = o * 0.9;
    fill.material.opacity = o * 0.25;
  }, linear);
  scene.remove(dome);
  dispose(dome);
}

/** Second Wind: green motes rising around the unit. */
export async function healFx(scene, at) {
  const group = new THREE.Group();
  group.position.set(at.x, 0, at.z);
  scene.add(group);
  const motes = Array.from({ length: 16 }, (_, i) => {
    const m = new THREE.Mesh(sphereGeo(0.045, 6, 5), glow(0x7dff9a, 0));
    m.userData = { a: (i / 16) * Math.PI * 2, d: Math.random() * 0.3 };
    group.add(m);
    return m;
  });
  const light = new SpellLight(0x6dff8a, 0, 3, 1.5);
  light.position.y = 0.6;
  // Light welling up from the floor: a soft ring, and a column rising out of it.
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.48, 40).rotateX(-Math.PI / 2), glow(0x9dffb0, 0));
  ring.position.y = 0.03;
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 1.6, 24, 1, true), new THREE.MeshBasicMaterial({
    map: rise(), color: 0x8dffa8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  column.position.y = 0.8;
  group.add(light, ring, column);
  await tween(1000, (t) => {
    light.intensity = Math.sin(t * Math.PI) * 3;
    const swell = Math.sin(Math.min(1, t * 1.3) * Math.PI);
    ring.scale.setScalar(0.7 + t * 0.6);
    ring.material.opacity = swell * 0.7;
    column.material.opacity = swell * 0.55;
    column.scale.set(1, 0.4 + easeOut(Math.min(1, t * 2)) * 0.6, 1);
    column.position.y = column.scale.y * 0.8;
    column.material.map.offset.y = -t * 0.6;
    for (const m of motes) {
      const lt = Math.min(1, Math.max(0, (t - m.userData.d) / 0.7));
      const ang = m.userData.a + lt * 2;
      m.position.set(Math.cos(ang) * 0.35, 0.1 + lt * 1.2, Math.sin(ang) * 0.35);
      m.material.opacity = Math.sin(lt * Math.PI);
    }
  }, linear);
  scene.remove(group);
  dispose(group);
}

/** Brief "!" flash over a unit taking an opportunity attack. */
export async function alertFx(scene, at) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.46, 32).rotateX(-Math.PI / 2), glow(0xff4a3a, 0));
  ring.position.set(at.x, 0.03, at.z);
  scene.add(ring);
  await tween(420, (t) => {
    ring.scale.setScalar(1 + t * 0.6);
    ring.material.opacity = Math.sin(t * Math.PI);
  });
  scene.remove(ring);
  dispose(ring);
}

/** Sacred Flame: a column of golden fire falling onto the target. */
export async function radiantFx(scene, at) {
  const group = new THREE.Group();
  group.position.set(at.x, 0, at.z);
  scene.add(group);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 3, 20, 1, true), glow(0xffd76b, 0));
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3, 12, 1, true), glow(0xfff6d0, 0));
  column.position.y = core.position.y = 1.5;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.45, 32).rotateX(-Math.PI / 2), glow(0xffc040, 0));
  ring.position.y = 0.03;
  const light = new SpellLight(0xffd070, 0, 4, 1.5);
  light.position.y = 0.8;
  group.add(column, core, ring, light);
  await tween(750, (t) => {
    const drop = Math.min(1, t / 0.25); // falls from the sky
    column.scale.set(1, drop, 1);
    core.scale.set(1, drop, 1);
    column.position.y = core.position.y = 3 - 1.5 * drop;
    const o = t < 0.25 ? drop : 1 - (t - 0.25) / 0.75;
    column.material.opacity = o * 0.45;
    core.material.opacity = o * 0.9;
    ring.material.opacity = o * 0.8;
    ring.scale.setScalar(1 + t * 1.2);
    light.intensity = o * 8;
  }, linear);
  scene.remove(group);
  dispose(group);
}

/** Lightning Bolt: a jagged white-blue bolt down the line, flickering, then gone. */
export async function lightningFx(scene, from, tiles) {
  const end = tiles.at(-1) ?? from;
  const a = new THREE.Vector3(from.x, 0.8, from.z);
  const b = new THREE.Vector3(end.x, 0.7, end.z);
  const len = Math.max(1, a.distanceTo(b));
  const side = new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize();
  const group = new THREE.Group();
  scene.add(group);
  const lights = [0.25, 0.6, 0.95].map((f) => {
    const l = new SpellLight(0x9ccaff, 0, 6, 1.4);
    l.position.copy(a).lerp(b, f);
    group.add(l);
    return l;
  });
  // A fresh jagged path for each flicker.
  const bolt = () => {
    const pts = [];
    const n = Math.max(4, Math.round(len * 2));
    for (let i = 0; i <= n; i++) {
      const p = a.clone().lerp(b, i / n);
      if (i && i < n) p.addScaledVector(side, (Math.random() - 0.5) * 0.45).y += (Math.random() - 0.5) * 0.3;
      pts.push(p);
    }
    const path = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1);
    const core = new THREE.Mesh(new THREE.TubeGeometry(path, n * 4, 0.035, 5), glow(0xffffff, 1));
    const halo = new THREE.Mesh(new THREE.TubeGeometry(path, n * 4, 0.13, 6), glow(0x6aa8ff, 0.5));
    const g = new THREE.Group();
    g.add(core, halo);
    // Forks crackling off the bolt, each a short jagged line that dies away.
    for (let i = 1; i < pts.length - 1; i++) {
      if (Math.random() > 0.55) continue;
      const fork = [pts[i].clone()];
      const dir = b.clone().sub(a).normalize().multiplyScalar(0.25).addScaledVector(side, (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.2));
      for (let j = 0; j < 3; j++) {
        const p = fork.at(-1).clone().add(dir).addScaledVector(side, (Math.random() - 0.5) * 0.2);
        p.y += (Math.random() - 0.65) * 0.25;
        fork.push(p);
      }
      const fp = new THREE.CatmullRomCurve3(fork, false, 'catmullrom', 0.1);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(fp, 8, 0.016, 4), glow(0xdff0ff, 0.9)));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(fp, 8, 0.06, 5), glow(0x6aa8ff, 0.35)));
    }
    return g;
  };
  let current = null;
  let flicks = 0;
  await tween(650, (t) => {
    const want = Math.min(3, Math.floor(t * 9)); // three flickers, then fade
    if (!current || want > flicks) {
      if (current) { group.remove(current); dispose(current); }
      current = bolt();
      group.add(current);
      flicks = want;
    }
    const o = t < 0.35 ? 1 : 1 - (t - 0.35) / 0.65;
    current.children.forEach((c, i) => {
      c.material.opacity = o * (i % 2 ? 0.45 : 0.7 + Math.random() * 0.3);
    });
    for (const l of lights) l.intensity = o * (6 + Math.random() * 6);
  }, linear);
  scene.remove(group);
  dispose(group);
  burstFx(scene, end, { colors: [0xffffff, 0xbfe0ff, 0x8cc0ff], count: 16, size: 0.035, glowing: true, y: 0.6, speed: 3 }); // sparks where it grounds
}

/**
 * Spiritual Weapon: a floating spectral mace that stays on the board for the fight.
 * Returns { group, flyTo(to), strike(), remove() }.
 */
export function spiritWeapon(scene, at) {
  const group = new THREE.Group();
  const mace = new THREE.Group();
  const gold = () => glow(0xffd76b, 0.85);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.55, 8), gold());
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), glow(0xfff1c0, 0.95));
  head.position.y = 0.32;
  for (let i = 0; i < 4; i++) {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.12), gold());
    fl.position.y = 0.32;
    fl.rotation.y = (i * Math.PI) / 4;
    mace.add(fl);
  }
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), glow(0xffc84a, 0.18));
  halo.position.y = 0.3;
  mace.add(handle, head, halo);
  mace.rotation.z = 0.35;
  group.add(mace, new SpellLight(0xffd070, 2.5, 3, 1.6));
  group.position.set(at.x, 0.9, at.z);
  scene.add(group);
  const bob = setInterval(() => {
    group.position.y = 0.9 + Math.sin(performance.now() / 380) * 0.06;
    mace.rotation.y += 0.04;
  }, 33);
  return {
    group,
    async flyTo(to) {
      const from = group.position.clone();
      await tween(320 + from.distanceTo(new THREE.Vector3(to.x, 0.9, to.z)) * 40, (t) => {
        group.position.x = from.x + (to.x - from.x) * t;
        group.position.z = from.z + (to.z - from.z) * t;
      }, easeOut);
    },
    async strike(toward) {
      // Swing down through the foe and back up.
      await tween(160, (t) => { mace.rotation.z = 0.35 - t * 1.9; }, easeOut);
      await tween(220, (t) => { mace.rotation.z = -1.55 + t * 1.9; });
    },
    remove() {
      clearInterval(bob);
      scene.remove(group);
      dispose(group);
    },
  };
}

/** Turn Undead: a golden ring of holy light sweeping outward. */
export async function turnFx(scene, at, radius, tint = [0xffe08a, 0xffd060, 0xffd070]) {
  const group = new THREE.Group();
  group.position.set(at.x, 0, at.z);
  scene.add(group);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 64).rotateX(-Math.PI / 2), glow(tint[0], 0));
  ring.position.y = 0.04;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.5, 48, 1, true), glow(tint[1], 0));
  wall.position.y = 0.25;
  const light = new SpellLight(tint[2], 0, radius + 2, 1.2);
  light.position.y = 1;
  group.add(ring, wall, light);
  await tween(1000, (t) => {
    const r = 0.3 + t * radius;
    ring.scale.setScalar(r);
    wall.scale.set(r, 1 - t * 0.7, r);
    const o = Math.sin(Math.min(1, t * 1.2) * Math.PI);
    ring.material.opacity = o * 0.9;
    wall.material.opacity = o * 0.3;
    light.intensity = o * 6;
  }, easeOut);
  scene.remove(group);
  dispose(group);
}

/** Shatter's ring of sound: Turn Undead's ring in a cold blue. */
export const SHATTER_TINT = [0xbfe6ff, 0x8cc8ff, 0x9fd4ff];
export const ENTANGLE_TINT = [0x7fc24a, 0x4f9a2a, 0x9ad46a];
export const STORM_TINT = [0xe8f4ff, 0xa8d0ff, 0xfff6b0];
export const CAVE_TINT = [0xa89880, 0x7a6a58, 0xc8b8a0]; // rules 10: a cave-in's dust
export const FOG_TINT = [0xe0e4e8, 0xc0c6cc, 0xf0f2f4]; // Fog Cloud
export const GREASE_TINT = [0x8a7a3a, 0x6a5a2a, 0xa89a50]; // Grease

/** Animate Dead: green wisps spiralling down into a corpse. */
export async function raiseFx(scene, at) {
  const group = new THREE.Group();
  group.position.set(at.x, 0, at.z);
  scene.add(group);
  const wisps = Array.from({ length: 24 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), glow(i % 3 ? 0x60ff90 : 0xd0ffe0, 0));
    m.userData = { a: (i / 24) * Math.PI * 2, d: Math.random() * 0.25 };
    group.add(m);
    return m;
  });
  const sigil = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 6).rotateX(-Math.PI / 2), glow(0x40ff70, 0));
  sigil.position.y = 0.03;
  const light = new SpellLight(0x40ff70, 0, 4, 1.5);
  light.position.y = 0.5;
  group.add(sigil, light);
  await tween(1100, (t) => {
    const o = Math.sin(t * Math.PI);
    light.intensity = o * 6;
    sigil.material.opacity = o * 0.9;
    sigil.rotation.y = t * 3;
    for (const m of wisps) {
      const lt = Math.min(1, Math.max(0, (t - m.userData.d) / 0.75));
      const ang = m.userData.a - lt * 5;
      const r = 0.7 * (1 - lt) + 0.05;
      m.position.set(Math.cos(ang) * r, 1.4 * (1 - lt) + 0.05, Math.sin(ang) * r);
      m.material.opacity = Math.sin(lt * Math.PI);
    }
  }, linear);
  scene.remove(group);
  dispose(group);
}

/** Fireball: a bead of fire arcs to the point, then a blast fills the radius. */
export async function fireballFx(scene, from, center, tiles, onBoom) {
  const bead = new THREE.Group();
  bead.add(
    new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), glow(0xfff0b0)),
    new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), glow(0xff7a1a, 0.6)),
    new SpellLight(0xff8a2a, 7, 6, 1.4),
  );
  const a = new THREE.Vector3(from.x, 1, from.z);
  const b = new THREE.Vector3(center.x, 0.5, center.z);
  const ctrl = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 1.6 + a.distanceTo(b) * 0.15, 0));
  const curve = new THREE.QuadraticBezierCurve3(a, ctrl, b);
  scene.add(bead);
  const trail = new Trail(scene, { color: 0xff8a2a, size: 0.32, life: 0.35 });
  await tween(420 + a.distanceTo(b) * 30, (t) => {
    bead.position.copy(curve.getPoint(t));
    trail.drop(bead.position);
    trail.age();
  }, linear);
  trail.fade();
  scene.remove(bead);
  dispose(bead);
  onBoom?.();

  const group = new THREE.Group();
  scene.add(group);
  const light = new SpellLight(0xff7a1a, 0, 14, 1.2);
  light.position.set(center.x, 1.2, center.z);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), softGround(glow(0xffa040, 0.85), 0, 0.45));
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), softGround(glow(0xfff2c0, 1), 0, 0.35));
  ball.position.set(center.x, 0.4, center.z);
  core.position.copy(ball.position);
  group.add(light, ball, core);

  const flames = tiles.map((t) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 7), glow([0xffd36b, 0xff9a3c, 0xff5a1a][(t.x + t.z) % 3], 0));
    m.position.set(t.x + (Math.random() - 0.5) * 0.4, 0.2, t.z + (Math.random() - 0.5) * 0.4);
    m.userData = { delay: Math.hypot(t.x - center.x, t.z - center.z) * 0.05, h: 0.8 + Math.random() };
    group.add(m);
    return m;
  });
  const radius = tiles.reduce((r, t) => Math.max(r, Math.hypot(t.x - center.x, t.z - center.z)), 1);
  let smoked = false;
  await tween(1100, (t) => {
    light.intensity = 30 * Math.sin(Math.min(1, t * 1.6) * Math.PI);
    const grow = easeOut(Math.min(1, t * 2.2));
    ball.scale.setScalar(0.2 + grow * radius * 0.9);
    ball.material.opacity = 0.75 * (1 - t);
    core.scale.setScalar(0.2 + grow * radius * 0.45);
    core.material.opacity = Math.max(0, 1 - t * 2.2);
    for (const m of flames) {
      const lt = Math.min(1, Math.max(0, (t - m.userData.delay) / 0.6));
      const s = Math.sin(lt * Math.PI);
      m.scale.set(0.6 + s, m.userData.h * (0.3 + s * 1.4), 0.6 + s);
      m.position.y = 0.15 + lt * 0.6;
      m.material.opacity = s * 0.9;
    }
    if (!smoked && t > 0.3) {
      smoked = true;
      smokeFx(scene, center, radius); // rolls up and hangs a while (not awaited)
      embersFx(scene, tiles);
    }
  }, linear);
  scene.remove(group);
  dispose(group);
}

/** Ice Storm: a cold flash over the point, then hailstones hammer every tile in the radius. */
export async function iceStormFx(scene, center, tiles, onImpact) {
  const group = new THREE.Group();
  scene.add(group);
  const light = new SpellLight(0x9fd8ff, 0, 14, 1.2);
  light.position.set(center.x, 2.5, center.z);
  const cloud = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.25, 24), glow(0xcfe8ff, 0));
  cloud.position.set(center.x, 3.4, center.z);
  group.add(light, cloud);
  const radius = tiles.reduce((r, t) => Math.max(r, Math.hypot(t.x - center.x, t.z - center.z)), 1);
  const stones = [];
  for (const t of tiles) {
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07 + Math.random() * 0.05, 0), glow([0xffffff, 0xd8f0ff, 0x9fd0ff][(t.x + t.z + i) % 3], 0));
      m.position.set(t.x + (Math.random() - 0.5) * 0.7, 3.4, t.z + (Math.random() - 0.5) * 0.7);
      m.userData = { delay: 0.15 + Math.random() * 0.45 };
      group.add(m);
      stones.push(m);
    }
  }
  let struck = false;
  await tween(1300, (t) => {
    light.intensity = 18 * Math.sin(Math.min(1, t * 1.3) * Math.PI);
    cloud.scale.set(radius * easeOut(Math.min(1, t * 4)), 1, radius * easeOut(Math.min(1, t * 4)));
    cloud.material.opacity = 0.35 * Math.sin(Math.min(1, t) * Math.PI);
    for (const m of stones) {
      const lt = Math.min(1, Math.max(0, (t - m.userData.delay) / 0.3));
      m.position.y = 3.4 - lt * lt * 3.3;
      m.material.opacity = lt > 0 && lt < 1 ? 0.95 : lt >= 1 ? Math.max(0, 0.9 - (t - m.userData.delay - 0.3) * 4) : 0;
    }
    if (!struck && t > 0.35) {
      struck = true;
      onImpact?.();
      frostCrystalsFx(scene, tiles); // rime crystals spring up, then shatter (not awaited)
    }
  }, linear);
  scene.remove(group);
  dispose(group);
}

// --- impact particles -----------------------------------------------------------
const chipGeo = new THREE.BoxGeometry(1, 1, 1);

/**
 * A spray of small chips flying out and falling under gravity.
 * opts: color(s), count, speed, size, y (height), glowing (additive, for sparks/embers),
 * dir: {x, z} to bias the spray away from the attacker.
 */
export function burstFx(scene, at, {
  colors = [0xb01818], count = 14, speed = 2.6, size = 0.05, y = 0.65, glowing = false, dir = null, life = 650, rise = false,
} = {}) {
  const group = new THREE.Group();
  scene.add(group);
  const parts = [];
  for (let i = 0; i < count; i++) {
    const color = colors[i % colors.length];
    const m = new THREE.Mesh(chipGeo, glowing ? glow(color, 1)
      : new THREE.MeshStandardMaterial({ color, roughness: 0.6, transparent: true }));
    const s = size * (0.6 + Math.random() * 0.8);
    m.scale.set(s, s, s);
    m.position.set(at.x, y, at.z);
    const a = Math.random() * Math.PI * 2;
    const v = new THREE.Vector3(Math.cos(a), 0.6 + Math.random() * 1.1, Math.sin(a)).multiplyScalar(speed * (0.4 + Math.random() * 0.6));
    if (dir) v.add(new THREE.Vector3(dir.x, 0, dir.z).normalize().multiplyScalar(speed * 0.7));
    m.userData.v = v;
    m.userData.spin = new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(12);
    group.add(m);
    parts.push(m);
  }
  let last = 0;
  return tween(life, (t) => {
    const dt = (t - last) * (life / 1000);
    last = t;
    for (const m of parts) {
      const { v, spin } = m.userData;
      if (rise) v.multiplyScalar(1 - 2.5 * dt).y += 0.6 * dt; // dust and ectoplasm drift up and hang
      else v.y -= 9.8 * dt;
      m.position.addScaledVector(v, dt);
      if (m.position.y < 0.02) {
        m.position.y = 0.02;
        if (glowing && v.y < -0.8) v.set(v.x * 0.7, -v.y * 0.45, v.z * 0.7); // a spark bounces
        else v.set(v.x * 0.4, 0, v.z * 0.4); // lands and skids
      } else {
        m.rotation.x += spin.x * dt;
        m.rotation.y += spin.y * dt;
      }
      m.material.opacity = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    }
  }, linear).then(() => {
    scene.remove(group);
    parts.forEach((m) => m.material.dispose());
  });
}

/** What a creature is made of, for what flies off it when it's hit (by its monster letter). */
const STUFF = {
  s: 'bone', // skeleton
  u: 'rot', h: 'rot', d: 'rot', // ghoul, ghast, zombie
  w: 'ichor', // the wight's black blood
  e: 'ghost', q: 'ghost', t: 'ghost', p: 'ghost', // specter, banshee, wraith, shadow
  y: 'linen', l: 'linen', // mummies
  a: 'stone', // gargoyle
  j: 'ochre', i: 'cube', // the oozes
  k: 'venom', // giant spider
  m: 'wood', // mimic
  x: 'knight', // the fallen knight: dark blood in plate
  E: 'frost', // the ice mephit: shards
};

const MAKEUP = {
  blood: [{ colors: [0x9a0f12, 0x6e0a0c, 0xc21d1d], size: 0.045 }],
  bone: [{ colors: [0xe8e0c8, 0xcfc6ad, 0xa89f88], size: 0.06, speed: 2.8 }, { colors: [0xb8b09a], size: 0.025, speed: 1.6, share: 0.4, life: 900 }],
  rot: [{ colors: [0x4a4a1c, 0x34361a, 0x5e5426], size: 0.05 }, { colors: [0x6f6a3a], size: 0.03, speed: 1.4, share: 0.4 }],
  ichor: [{ colors: [0x1c1418, 0x2e1a22, 0x40202a], size: 0.045 }],
  ghost: [{ colors: [0xbcd4ff, 0x8fa8e8, 0xe8f0ff], size: 0.035, speed: 1.3, glowing: true, life: 900, lift: true }],
  linen: [{ colors: [0xc8b48a, 0xa8946a, 0x8c7a56], size: 0.07, speed: 2.0, life: 900 }, { colors: [0xd8c8a0], size: 0.03, speed: 1.2, share: 0.6, life: 1100, lift: true }],
  stone: [{ colors: [0x7c7a74, 0x5f5d58, 0x96938a], size: 0.065, speed: 3.0 }, { colors: [0xa8a49a], size: 0.025, speed: 1.4, share: 0.6, life: 1000, lift: true }],
  ochre: [{ colors: [0xc8902a, 0xa86e18, 0xe0aa40], size: 0.06, speed: 2.2 }],
  cube: [{ colors: [0x8fd8b0, 0x6cc49a, 0xb8f0d0], size: 0.06, speed: 2.2 }],
  venom: [{ colors: [0x9bb23a, 0x6f8a24, 0xc0d050], size: 0.045 }],
  wood: [{ colors: [0x7a5530, 0x5c3e22, 0x9a7044], size: 0.06, speed: 2.8 }, { colors: [0x4a1a2a, 0x6a2236], size: 0.04, share: 0.5 }],
  knight: [{ colors: [0x3a0c10, 0x5a1014], size: 0.045, share: 0.6 }],
  frost: [{ colors: [0xdff4ff, 0xa8dcff, 0xffffff], size: 0.05, speed: 2.6, glowing: true, life: 800 }, { colors: [0xcfeeff], size: 0.022, speed: 1.2, share: 0.5, life: 1000, lift: true }],
};

/** What a heavy blow splashes on the wall behind, by what the creature is made of (render/scars.js). */
const SPLASH = {
  blood: { color: 0x8a0a0e }, knight: { color: 0x5a080c }, rot: { color: 0x2e2e10 }, ichor: { color: 0x120a0e },
  ochre: { color: 0x8a5c12 }, cube: { color: 0x3c8a64 }, venom: { color: 0x4a5e14 },
  bone: { color: 0x9a907a, dust: true }, linen: { color: 0x8c7a58, dust: true }, stone: { color: 0x5e5b54, dust: true },
};

/** What `target` ({ code, undead }) splashes on a wall when struck hard, or null (ghosts, wood). */
export function splashOf(target) {
  return SPLASH[STUFF[target.code] ?? (target.undead ? 'bone' : 'blood')] ?? null;
}

/** Sparks off plate and mail (heavily armoured targets) */
const SPARKS = { colors: [0xffe2a0, 0xffb84a, 0xfff4d0], size: 0.022, speed: 3.6, glowing: true, life: 420, share: 0.5 };

/**
 * What flies off a creature when it's hit: blood, or what it's made of (bone, rot, ectoplasm,
 * linen and dust, stone chips, ooze, ichor, splinters), and sparks off heavy armour.
 * `target`: where (x, z) and, when known, its `code`, `undead` and `ac`.
 */
export function hitFx(scene, target, from, { crit = false } = {}) {
  const dir = from ? { x: target.x - from.x, z: target.z - from.z } : null;
  const n = crit ? 26 : 14;
  const kind = STUFF[target.code] ?? (target.undead ? 'bone' : 'blood');
  const parts = [...MAKEUP[kind]];
  if ((target.ac ?? 0) >= 17 && kind !== 'stone') parts.push(SPARKS);
  const done = parts.map(({ share = 1, lift = false, ...o }) => burstFx(scene, target, {
    ...o, count: Math.max(3, Math.round(n * share)), dir: lift ? null : dir, rise: lift,
  }));
  return Promise.all(done);
}

/** A fire bolt bursting: a flash, a ring of flame and a shower of embers. */
export async function fireBurstFx(scene, at) {
  const group = new THREE.Group();
  group.position.set(at.x, 0.6, at.z);
  scene.add(group);
  const light = new SpellLight(0xff7a1a, 14, 5, 1.5);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), glow(0xffd080, 0.9));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 6, 24).rotateX(Math.PI / 2), glow(0xff6a1a, 0.8));
  group.add(light, flash, ring);
  burstFx(scene, at, { colors: [0xffd36b, 0xff8a2a, 0xff5a1a], count: 22, speed: 3.2, size: 0.04, glowing: true, y: 0.6, life: 750 });
  await tween(420, (t) => {
    flash.scale.setScalar(1 + t * 2.2);
    flash.material.opacity = 0.9 * (1 - t);
    ring.scale.setScalar(1 + t * 3);
    ring.material.opacity = 0.8 * (1 - t);
    light.intensity = 14 * (1 - t);
  }, easeOut);
  scene.remove(group);
  dispose(group);
}

// --- the d20 --------------------------------------------------------------------
/** A die face number drawn on a canvas, for the label on top of the d20. */
function numberSprite(text, color) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.font = 'bold 84px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 10;
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  g.strokeText(text, 64, 68);
  g.fillStyle = color;
  g.fillText(text, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.renderOrder = 10;
  return s;
}

/**
 * A d20 thrown up over `at`, tumbling, landing on `value`. A 20 lands gold, a 1 blood red.
 * Resolves once the die has landed (it lingers a moment, then fades on its own).
 */
export async function d20Fx(scene, at, value) {
  const nat20 = value === 20;
  const group = new THREE.Group();
  group.position.set(at.x, 0, at.z);
  scene.add(group);
  const die = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.42, 0),
    new THREE.MeshStandardMaterial({
      color: nat20 ? 0xe2b649 : 0x8a1a1a,
      emissive: nat20 ? 0x6a4400 : 0x501010,
      metalness: 0.35, roughness: 0.35, flatShading: true, transparent: true,
    }),
  );
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(die.geometry),
    new THREE.LineBasicMaterial({ color: nat20 ? 0xfff2c0 : 0xff9090, transparent: true }));
  die.add(edges);
  const light = new SpellLight(nat20 ? 0xffd36b : 0xff3030, 0, 3, 1.5);
  light.position.y = 1.4;
  group.add(die, light);

  // Thrown from the side, up, and down with two small bounces.
  const spin = new THREE.Vector3(9 + Math.random() * 4, 7 + Math.random() * 4, 5);
  const start = new THREE.Vector3(-0.7, 1.2, 0.5);
  await tween(900, (t) => {
    const bounce = t < 0.55 ? Math.sin((t / 0.55) * Math.PI) * 1.3
      : t < 0.8 ? Math.sin(((t - 0.55) / 0.25) * Math.PI) * 0.35
        : Math.sin(((t - 0.8) / 0.2) * Math.PI) * 0.1;
    die.position.set(start.x * (1 - t), 2.1 + bounce * 0.8 + (1 - t) * 0.3, start.z * (1 - t));
    const slow = 1 - t;
    die.rotation.set(spin.x * slow * slow, spin.y * slow * slow, spin.z * slow * slow);
    light.intensity = t * 5;
  }, linear);

  const num = numberSprite(String(value), nat20 ? '#ffe9a8' : '#ff8a8a');
  num.position.set(0, 2.95, 0);
  num.scale.setScalar(0.9);
  group.add(num);
  tween(300, (t) => num.scale.setScalar(0.9 + Math.sin(t * Math.PI) * 0.4 + t * 0.1), easeOut);

  // Linger, then fade away.
  tween(1300, (t) => {
    const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    die.material.opacity = fade;
    edges.material.opacity = fade;
    num.material.opacity = fade;
    light.intensity = 5 * fade;
    die.rotation.y += 0.01;
  }).then(() => {
    scene.remove(group);
    num.material.map.dispose();
    dispose(group);
  });
  await wait(250);
}

// --- weapon trails and dust -------------------------------------------------------
const SLASH_SEGS = 18;
/** A curved ribbon, brightest at its leading end (additive, so black is clear). */
function slashGeometry(color) {
  const pos = [];
  const col = [];
  const c = new THREE.Color(color);
  const span = Math.PI * 0.75;
  for (let i = 0; i <= SLASH_SEGS; i++) {
    const f = i / SLASH_SEGS;
    const a = -span / 2 + f * span;
    const r1 = 0.36;
    const r2 = 0.4 + 0.16 * f; // widens toward the blade
    pos.push(Math.sin(a) * r1, 0, Math.cos(a) * r1, Math.sin(a) * r2, 0, Math.cos(a) * r2);
    const k = f ** 1.6;
    for (let n = 0; n < 2; n++) col.push(c.r * k, c.g * k, c.b * k);
  }
  const idx = [];
  for (let i = 0; i < SLASH_SEGS; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/**
 * A melee swing's trail: a pale arc sweeping across in front of the attacker toward `to`,
 * gold on a critical hit. Drawn at `y` (the swing's height) on a slant; fades in 0.3 s.
 */
export async function slashFx(scene, from, to, { crit = false, y = 0.55, flip = false } = {}) {
  const group = new THREE.Group();
  group.position.set(from.x, from.y ?? 0, from.z);
  group.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
  const tilt = new THREE.Group();
  tilt.position.y = y;
  tilt.rotation.z = (flip ? 1 : -1) * 0.55; // a diagonal cut
  group.add(tilt);
  const mesh = new THREE.Mesh(slashGeometry(crit ? 0xffc860 : 0xc4cee0), new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  if (flip) mesh.scale.x = -1;
  tilt.add(mesh);
  scene.add(group);
  const still = calm();
  await tween(still ? 220 : 300, (t) => {
    mesh.rotation.y = still ? 0 : (flip ? 1 : -1) * (-1.1 + Math.min(1, t * 2.2) * 1.6);
    mesh.material.opacity = t < 0.45 ? 1 : 1 - (t - 0.45) / 0.55;
  }, linear);
  scene.remove(group);
  dispose(group);
}

let puffMap = null;
/** A soft round puff for dust and smoke sprites. */
export function puff() {
  if (puffMap) return puffMap;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  puffMap = new THREE.CanvasTexture(c);
  return puffMap;
}

/**
 * A puff of dust kicked up at floor level: a figure knocked down, shoved, landing or a door
 * slamming open. `dir` ({x, z}) blows it one way; `y` is the floor's height there.
 */
export async function dustFx(scene, at, { count = 10, size = 0.5, color = 0xe2d6c2, dir = null, y = 0, life = 700 } = {}) {
  const group = new THREE.Group();
  group.position.set(at.x, y, at.z);
  scene.add(group);
  const bias = dir ? new THREE.Vector2(dir.x, dir.z).normalize() : new THREE.Vector2();
  const parts = Array.from({ length: count }, (_, i) => {
    const s = new THREE.Sprite(softGround(new THREE.SpriteMaterial({ map: puff(), color, transparent: true, opacity: 0, depthWrite: false }), y, 0.18));
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    s.userData = { vx: Math.cos(a) * 0.55 + bias.x * 0.5, vz: Math.sin(a) * 0.55 + bias.y * 0.5, k: 0.7 + Math.random() * 0.6 };
    s.position.set(Math.cos(a) * 0.12, 0.1, Math.sin(a) * 0.12);
    group.add(s);
    return s;
  });
  const still = calm();
  await tween(life, (t) => {
    const spread = still ? 0.3 : 1 - (1 - t) ** 3;
    for (const s of parts) {
      const { vx, vz, k } = s.userData;
      s.position.set(vx * spread * 0.7 * k, 0.1 + t * 0.25 * k, vz * spread * 0.7 * k);
      s.scale.setScalar(size * k * (0.6 + t * 1.1));
      s.material.opacity = 0.75 * (t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85);
    }
  }, linear);
  scene.remove(group);
  for (const s of parts) s.material.dispose();
}

let starMap = null;
/** A four-pointed glint. */
export function star() {
  if (starMap) return starMap;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 10);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [w, h] of [[2.5, 30], [30, 2.5]]) {
    g.beginPath();
    g.ellipse(32, 32, w, h, 0, 0, Math.PI * 2);
    g.fill();
  }
  starMap = new THREE.CanvasTexture(c);
  return starMap;
}

/** Gold glinting up out of an opened chest: small stars that twinkle and drift up. */
export async function glintFx(scene, at, { color = 0xc89438, count = 10, y = 0.3 } = {}) {
  const group = new THREE.Group();
  group.position.set(at.x, y, at.z);
  scene.add(group);
  const still = calm();
  const parts = Array.from({ length: count }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: star(), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.userData = { x: (Math.random() - 0.5) * 0.45, z: (Math.random() - 0.5) * 0.45, rise: 0.2 + Math.random() * 0.4, at: Math.random() * 0.5, k: 0.12 + Math.random() * 0.1 };
    group.add(s);
    return s;
  });
  await tween(1300, (t) => {
    for (const s of parts) {
      const { x, z, rise, at: start, k } = s.userData;
      const p = Math.max(0, Math.min(1, (t - start) / 0.5));
      s.position.set(x, (still ? 0.1 : p * rise), z);
      s.scale.setScalar(k * Math.sin(p * Math.PI));
      s.material.opacity = 0.5 * Math.sin(p * Math.PI);
    }
  }, linear);
  scene.remove(group);
  for (const s of parts) s.material.dispose();
}

// --- lingering smoke, embers, frost and healing light ------------------------------

let riseMap = null;
/** A column's fall-off: full at its foot, gone at its top, in soft streaks going up. */
function rise() {
  if (riseMap) return riseMap;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 64;
    const w = 2 + Math.random() * 6;
    const grad = g.createLinearGradient(0, 128, 0, 0);
    grad.addColorStop(0, `rgba(255,255,255,${0.3 + Math.random() * 0.4})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(x, 0, w, 128);
  }
  riseMap = new THREE.CanvasTexture(c);
  riseMap.wrapS = riseMap.wrapT = THREE.RepeatWrapping;
  return riseMap;
}

/** A trail of glowing puffs left behind something flying: drop() a puff, age() them each frame. */
class Trail {
  constructor(scene, { color, size, life }) {
    Object.assign(this, { scene, color, size, life, parts: [], last: performance.now() });
  }

  drop(at) {
    if (calm()) return;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color: this.color, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.08));
    s.scale.setScalar(this.size);
    s.userData.born = performance.now();
    this.scene.add(s);
    this.parts.push(s);
  }

  age() {
    const now = performance.now();
    for (const s of this.parts) {
      const k = Math.min(1, (now - s.userData.born) / (this.life * 1000));
      s.material.opacity = 0.8 * (1 - k);
      s.scale.setScalar(this.size * (1 - k * 0.6));
      s.position.y += 0.004;
    }
  }

  /** The rest fade out on their own. */
  fade() {
    const parts = this.parts;
    this.parts = [];
    const from = parts.map((s) => s.material.opacity);
    return tween(this.life * 1000, (t) => parts.forEach((s, i) => { s.material.opacity = from[i] * (1 - t); }), linear).then(() => {
      for (const s of parts) {
        this.scene.remove(s);
        s.material.dispose();
      }
    });
  }
}

/** Dark smoke rolling up from a blast and hanging over it a while before it thins away. */
export function smokeFx(scene, center, radius = 1) {
  if (calm()) return Promise.resolve();
  const group = new THREE.Group();
  group.position.set(center.x, 0, center.z);
  scene.add(group);
  const n = Math.round(10 + radius * 6);
  const parts = Array.from({ length: n }, () => {
    const s = new THREE.Sprite(softGround(new THREE.SpriteMaterial({ map: puff(), color: 0x1e1a18, transparent: true, opacity: 0, depthWrite: false }), 0, 0.35));
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * radius * 0.8;
    s.userData = { x: Math.cos(a) * d, z: Math.sin(a) * d, up: 0.9 + Math.random() * 1.1, k: 0.6 + Math.random() * 0.7, at: Math.random() * 0.25, spin: (Math.random() - 0.5) * 0.4 };
    group.add(s);
    return s;
  });
  return tween(2600, (t) => {
    for (const s of parts) {
      const { x, z, up, k, at, spin } = s.userData;
      const lt = Math.min(1, Math.max(0, (t - at) / (1 - at)));
      const climb = easeOut(lt);
      s.position.set(x * (1 + climb * 0.4), 0.3 + climb * up, z * (1 + climb * 0.4));
      s.scale.setScalar((0.5 + climb * 1.1) * k);
      s.material.rotation = spin * lt * 6;
      s.material.opacity = lt <= 0 ? 0 : 0.85 * Math.min(1, lt * 6) * (1 - lt) ** 1.1;
    }
  }, linear).then(() => {
    scene.remove(group);
    for (const s of parts) s.material.dispose();
  });
}

/** Embers left glowing on the blasted floor, drifting up and winking out. */
export function embersFx(scene, tiles) {
  if (calm()) return Promise.resolve();
  const group = new THREE.Group();
  scene.add(group);
  const parts = [];
  for (const t of tiles) {
    for (let i = 0; i < 2; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color: [0xffb050, 0xff7a20, 0xffd080][(i + t.x) % 3], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.userData = { x: t.x + (Math.random() - 0.5) * 0.8, z: t.z + (Math.random() - 0.5) * 0.8, at: Math.random() * 0.4, up: 0.4 + Math.random() * 1.2, wob: Math.random() * 6 };
      s.scale.setScalar(0.07 + Math.random() * 0.05);
      group.add(s);
      parts.push(s);
    }
  }
  return tween(2400, (t) => {
    for (const s of parts) {
      const { x, z, at, up, wob } = s.userData;
      const lt = Math.min(1, Math.max(0, (t - at) / 0.6));
      s.position.set(x + Math.sin(wob + lt * 5) * 0.08, 0.06 + lt * up, z + Math.cos(wob + lt * 4) * 0.08);
      s.material.opacity = lt <= 0 || lt >= 1 ? 0 : Math.sin(lt * Math.PI) * (0.7 + 0.3 * Math.sin(lt * 40 + wob));
    }
  }, linear).then(() => {
    scene.remove(group);
    for (const s of parts) s.material.dispose();
  });
}

const CRYSTAL = new THREE.ConeGeometry(0.075, 0.42, 5).translate(0, 0.21, 0);
/** Rime crystals springing up across the frozen tiles, glinting, then shattering into shards. */
export function frostCrystalsFx(scene, tiles) {
  const group = new THREE.Group();
  scene.add(group);
  const ice = new THREE.MeshStandardMaterial({ color: 0xcfeeff, emissive: 0x3a6a90, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 });
  const spikes = [];
  for (const t of tiles) {
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(CRYSTAL, ice);
      m.position.set(t.x + (Math.random() - 0.5) * 0.7, 0, t.z + (Math.random() - 0.5) * 0.7);
      m.rotation.set((Math.random() - 0.5) * 0.9, Math.random() * Math.PI, (Math.random() - 0.5) * 0.9);
      m.userData = { h: 0.6 + Math.random() * 0.9, at: Math.random() * 0.25 };
      m.scale.setScalar(0.001);
      group.add(m);
      spikes.push(m);
    }
  }
  return tween(900, (t) => {
    for (const m of spikes) {
      const lt = easeOut(Math.min(1, Math.max(0, (t - m.userData.at) / 0.5)));
      m.scale.set(0.6 + lt * 0.6, Math.max(0.001, lt * m.userData.h), 0.6 + lt * 0.6);
    }
  }, linear).then(() => wait(500)).then(() => {
    // They shatter: each spike bursts into glinting shards.
    const shards = [];
    for (const t of tiles) shards.push(burstFx(scene, t, { colors: [0xffffff, 0xd8f0ff, 0x9fd0ff], count: 7, size: 0.04, y: 0.15, speed: 1.8, glowing: true, life: 500 }));
    scene.remove(group);
    ice.dispose();
    return Promise.all(shards);
  });
}

/** A ghost's trail: a faint smear of its colour left where it passed, fading as it drifts up. */
export function ghostWisp(scene, at, color, height = 1.2) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.position.set(at.x + (Math.random() - 0.5) * 0.1, at.y + (Math.random() - 0.5) * height * 0.3, at.z + (Math.random() - 0.5) * 0.1);
  s.scale.set(height * 0.45, height * 0.7, 1);
  s.raycast = () => {};
  scene.add(s);
  const y0 = s.position.y;
  return tween(750, (t) => {
    s.material.opacity = 0.16 * (1 - t) * Math.min(1, t * 6);
    s.position.y = y0 + t * 0.15;
    s.scale.x = height * 0.45 * (1 - t * 0.5);
  }, linear).then(() => {
    scene.remove(s);
    s.material.dispose();
  });
}

/**
 * Grave mode: a hero's soul leaving the body, a pale glow rising and thinning with a few motes
 * trailing it. Drawn only, no light; the caller skips it under calm().
 */
export function soulFx(scene, at, { color = 0xcfe4ff, rise = 1.7, ms = 2600 } = {}) {
  keepAwake(ms + 100);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.raycast = () => {};
  scene.add(glow);
  const motes = Array.from({ length: 9 }, (_, i) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color: 0xeaf4ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.raycast = () => {};
    m.userData = { lag: 0.08 + i * 0.05, ph: Math.random() * 6.3, r: 0.06 + Math.random() * 0.12 };
    scene.add(m);
    return m;
  });
  const at0 = (t) => Math.max(0, Math.min(1, t));
  return tween(ms, (t) => {
    const k = easeOut(t);
    const y = at.y + k * rise;
    const sway = Math.sin(t * 7) * 0.06 * (1 - t);
    glow.position.set(at.x + sway, y, at.z);
    const w = 0.55 + t * 0.35;
    glow.scale.set(w, w * (1.6 - t * 0.4), 1);
    glow.material.opacity = Math.min(1, t * 5) * (1 - t) ** 1.3;
    for (const m of motes) {
      const { lag, ph, r } = m.userData;
      const u = at0((t - lag) / (1 - lag));
      m.position.set(at.x + Math.sin(ph + u * 9) * r, at.y + easeOut(u) * rise * 0.92, at.z + Math.cos(ph + u * 9) * r);
      m.scale.setScalar(0.1 * (1 - u * 0.5));
      m.material.opacity = u > 0 ? 0.9 * Math.min(1, u * 8) * (1 - u) : 0;
    }
  }, linear).then(() => {
    for (const s of [glow, ...motes]) {
      scene.remove(s);
      s.material.dispose();
    }
  });
}

const ICICLE = new THREE.ConeGeometry(0.06, 0.5, 5).rotateX(Math.PI);
/** Act six's icefall: icicles drop from the roof onto `at` and shatter in a spray of shards. */
export async function iceShardsFx(scene, at) {
  const group = new THREE.Group();
  group.position.set(at.x, 0, at.z);
  scene.add(group);
  const ice = new THREE.MeshStandardMaterial({ color: 0xdff4ff, emissive: 0x3a6a90, emissiveIntensity: 0.5, roughness: 0.1, transparent: true, opacity: 0.9 });
  const spikes = Array.from({ length: 4 }, (_, i) => {
    const m = new THREE.Mesh(ICICLE, ice);
    m.position.set((Math.random() - 0.5) * 0.6, 3, (Math.random() - 0.5) * 0.6);
    m.scale.setScalar(0.7 + Math.random() * 0.6);
    m.userData.delay = i * 0.12;
    group.add(m);
    return m;
  });
  await tween(520, (t) => {
    for (const m of spikes) {
      const lt = Math.min(1, Math.max(0, (t - m.userData.delay) / (1 - m.userData.delay)));
      m.position.y = 3 - lt * lt * 2.7;
      m.visible = lt < 1;
    }
  }, linear);
  burstFx(scene, { x: at.x, z: at.z }, { colors: [0xf2fbff, 0xbfe6ff, 0x8fcaf0], count: 16, speed: 2, size: 0.045, y: 0.35, life: 550 });
  scene.remove(group);
  ice.dispose();
}
