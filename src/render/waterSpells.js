/**
 * Spells meeting water (drawn only; the rules don't know): lightning that touches a pool runs
 * across all of it in crackling arcs, fire on water boils off in steam with a hiss, and cold
 * glazes the water with a skin of ice that lasts until the next round (`thaw`, from main.js's
 * `round` event). Called through `board.water.meet(kind, tiles)` from the spell's case in
 * animate.js. Lightning and steam skip under `calm()`; the glaze still shows, fading in place.
 */
import * as THREE from 'three';
import { key } from '../game/grid.js';
import { tween, linear, easeOut, calm, keepAwake } from './tween.js';
import { SpellLight } from './lights.js';
import { puff } from './effects.js';
import { sfx } from '../audio/sfx.js';

const SURFACE = 0.05; // just over the water sheet and its light (water.js)
const POOL_MAX = 28; // how far an arc runs through one pool

/** The wet tiles among `tiles`. */
const wetOf = (water, tiles) => tiles.filter((t) => water.isWet(t.x, t.z));

/** Every water tile joined to `from` (side by side), up to POOL_MAX. */
function poolFrom(water, from) {
  const seen = new Set(from.map((t) => key(t.x, t.z)));
  const out = [...from];
  for (let i = 0; i < out.length && out.length < POOL_MAX; i++) {
    const { x, z } = out[i];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = key(x + dx, z + dz);
      if (seen.has(k) || !water.isWet(x + dx, z + dz)) continue;
      seen.add(k);
      out.push({ x: x + dx, z: z + dz });
    }
  }
  return out;
}

const glowMat = (color, opacity) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });

/** Lightning across a pool: jagged arcs from tile to tile, flickering for a moment. */
function arcs(water, pool) {
  if (calm() || !pool.length) return Promise.resolve();
  const group = new THREE.Group();
  water.group.add(group);
  const y = (t) => water.lift(t.x, t.z) + SURFACE + 0.02;
  const links = [];
  const inPool = new Set(pool.map((t) => key(t.x, t.z)));
  for (const t of pool) {
    for (const [dx, dz] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      if (inPool.has(key(t.x + dx, t.z + dz))) links.push([t, { x: t.x + dx, z: t.z + dz }]);
    }
  }
  const mid = pool.reduce((a, t) => ({ x: a.x + t.x / pool.length, z: a.z + t.z / pool.length }), { x: 0, z: 0 });
  const light = new SpellLight(0x9ccaff, 0, 7, 1.6);
  light.position.set(mid.x, y(pool[0]) + 0.5, mid.z);
  group.add(light);
  const core = glowMat(0xf2f8ff, 0.95);
  const halo = glowMat(0x5f9dff, 0.4);
  const flicker = () => {
    for (const c of [...group.children]) if (c !== light) { group.remove(c); c.geometry.dispose(); }
    for (const [a, b] of links) {
      if (Math.random() < 0.35) continue;
      const pts = [];
      for (let i = 0; i <= 4; i++) {
        const f = i / 4;
        const jig = i && i < 4 ? 0.18 : 0;
        pts.push(new THREE.Vector3(
          a.x + (b.x - a.x) * f + (Math.random() - 0.5) * jig,
          y(a) + (i && i < 4 ? Math.random() * 0.12 : 0),
          a.z + (b.z - a.z) * f + (Math.random() - 0.5) * jig,
        ));
      }
      const path = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(path, 10, 0.014, 4), core));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(path, 10, 0.05, 5), halo));
    }
  };
  let next = 0;
  keepAwake(900);
  return tween(850, (t) => {
    if (t >= next) { flicker(); next = t + 0.09; }
    const fade = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
    core.opacity = 0.95 * fade;
    halo.opacity = 0.4 * fade;
    light.intensity = 3.2 * fade * (0.6 + Math.random() * 0.4);
  }, linear).then(() => {
    water.group.remove(group);
    group.traverse((o) => o.geometry?.dispose());
    core.dispose();
    halo.dispose();
    light.dispose?.();
  });
}

/** Fire on water: white steam rolling up off each wet tile, with a hiss. */
function steam(water, wet) {
  if (!wet.length) return Promise.resolve();
  sfx.play((t) => sfx.hissNow(t, 2.5));
  if (calm()) return Promise.resolve();
  const group = new THREE.Group();
  water.group.add(group);
  const parts = [];
  for (const t of wet.slice(0, 24)) {
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color: 0xe4ecef, transparent: true, opacity: 0, depthWrite: false }));
      s.userData = {
        x: t.x + (Math.random() - 0.5) * 0.8, z: t.z + (Math.random() - 0.5) * 0.8, y: water.lift(t.x, t.z) + SURFACE,
        up: 0.9 + Math.random() * 1.3, at: Math.random() * 0.3, k: 0.6 + Math.random() * 0.7, drift: (Math.random() - 0.5) * 0.5,
      };
      group.add(s);
      parts.push(s);
    }
  }
  keepAwake(2700);
  return tween(2600, (t) => {
    for (const s of parts) {
      const { x, z, y, up, at, k, drift } = s.userData;
      const lt = Math.min(1, Math.max(0, (t - at) / (1 - at)));
      const climb = easeOut(lt);
      s.position.set(x + drift * climb, y + 0.1 + climb * up, z + drift * climb * 0.5);
      s.scale.setScalar((0.35 + climb * 1.2) * k);
      s.material.opacity = lt <= 0 ? 0 : 0.8 * Math.min(1, lt * 5) * (1 - lt) ** 1.2;
    }
  }, linear).then(() => {
    water.group.remove(group);
    for (const s of parts) s.material.dispose();
  });
}

let iceMap = null;
/** A pale skin of ice with white cracks, tiling across tiles. */
function iceTexture() {
  if (iceMap) return iceMap;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 10, 64, 64, 90);
  grad.addColorStop(0, 'rgba(200,232,248,0.75)');
  grad.addColorStop(1, 'rgba(160,205,232,0.6)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 9; i++) {
    g.lineWidth = 0.6 + r() * 1.2;
    g.beginPath();
    let x = r() * 128;
    let y = r() * 128;
    g.moveTo(x, y);
    for (let j = 0; j < 4; j++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); }
    g.stroke();
  }
  iceMap = new THREE.CanvasTexture(c);
  iceMap.colorSpace = THREE.SRGBColorSpace;
  iceMap.wrapS = iceMap.wrapT = THREE.RepeatWrapping;
  return iceMap;
}

/** Cold on water: a glaze over each wet tile, until `thaw`. */
function glaze(water, wet) {
  if (!wet.length) return;
  water.glazed ??= new Map();
  for (const t of wet) {
    const k = key(t.x, t.z);
    if (water.glazed.has(k)) continue;
    const mat = new THREE.MeshBasicMaterial({
      map: iceTexture(), color: 0xb8d0dc, transparent: true, opacity: 0, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.02).rotateX(-Math.PI / 2), mat);
    plane.position.set(t.x, water.lift(t.x, t.z) + SURFACE + 0.004, t.z);
    plane.rotation.y = ((t.x * 7 + t.z * 13) % 4) * (Math.PI / 2); // the cracks don't line up tile to tile
    plane.raycast = () => {};
    plane.renderOrder = 2;
    plane.userData.at = { x: t.x, z: t.z };
    water.group.add(plane);
    water.glazed.set(k, plane);
    tween(calm() ? 250 : 600, (f) => { mat.opacity = 0.8 * f * fogAt(water, t); }, easeOut);
  }
  keepAwake(700);
}

const fogAt = (water, t) => water.board.cells.get(key(t.x, t.z))?.f ?? 1;

/** The glaze melts away (the next round), or only on `tiles` (fire on it). */
export function thaw(water, tiles = null) {
  if (!water.glazed?.size) return;
  const keys = tiles ? tiles.map((t) => key(t.x, t.z)).filter((k) => water.glazed.has(k)) : [...water.glazed.keys()];
  if (!keys.length) return;
  const planes = keys.map((k) => water.glazed.get(k));
  for (const k of keys) water.glazed.delete(k);
  keepAwake(900);
  tween(800, (f) => { for (const p of planes) p.material.opacity = 0.8 * (1 - f) * fogAt(water, p.userData.at); }, linear)
    .then(() => {
      for (const p of planes) {
        water.group.remove(p);
        p.geometry.dispose();
        p.material.dispose();
      }
    });
}

/**
 * A spell of `kind` ('fire', 'lightning' or 'cold') met `tiles`: what the water there does.
 * Resolves when its show is done (the glaze stays).
 */
export function meetWater(water, kind, tiles) {
  if (!water?.wet?.size || !tiles?.length) return Promise.resolve();
  const wet = wetOf(water, tiles);
  if (!wet.length) return Promise.resolve();
  if (kind === 'lightning') return arcs(water, poolFrom(water, wet)); // the spell's own thunder carries it
  if (kind === 'fire') {
    thaw(water, wet); // fire melts any glaze it falls on
    return steam(water, wet);
  }
  if (kind === 'cold') glaze(water, wet);
  return Promise.resolve();
}
