// Dungeon geometry plus tile highlight layers.

import * as THREE from 'three';
import { key } from '../game/grid.js';
import { tween, wait, easeOut, easeInOut, linear, keepAwake, calm } from './tween.js';
import { dustFx, glintFx } from './effects.js';
import { Motes } from './motes.js';
import { Atmosphere } from './atmosphere.js';
import { gust } from './gust.js';
import { Marks } from './marks.js';
import { Floors } from './floors.js';
import { ditherable, ditherableInstanced } from './dither.js';
import { Tracks, PUFF } from './tracks.js';
import { WaterMirror } from './reflect.js';
import { Clutter } from './clutter.js';
import { Coins } from './coins.js';
import { Sparkle } from './sparkle.js';
import { Scars } from './scars.js';
import { Eyes } from './eyes.js';
import { Arrows } from './arrows.js';
import { Wisps } from './wisps.js';
import { Life } from './life.js';
import { Critters } from './critters.js';
import { kitReady, piece, pieceSpec } from './dungeonKit.js';
import { stoneSide, stoneTop, stoneBlock } from './stone.js';
import { Haze } from './haze.js';
import { inFront } from './view.js';
import { Bedrock, rockTexture, shaftRubble } from './bedrock.js';
import { dressWalls } from './wallDecor.js';
import { Hangings } from './hangings.js';
import { sconce } from './sconces.js';
import { Moths } from './moths.js';
import { Glowcaps } from './glowcaps.js';
import { Weather } from './weather.js';
import { createTorchHaloSprite } from './cinematicFx.js';
import { Water } from './water.js';
import { stoneGrain } from './grain.js';
import { FLAME_GEO, flameMaterial, flameShader, flameTime } from './flame.js';
import { bounceLight, beginBounce, addBounce, endBounce } from './bounce.js';
import { contactShadow } from './rim.js';
import { SpellLight } from './lights.js';

/** Wall height when built from the tile kit (the pack's walls are 4 units: squashed to fit). */
const KIT_WALL = 1.0;
const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const GHOST = new THREE.Color(0.3, 0.36, 0.5); // a floor left by the stairs: dim and cold (focusFloor)
const GHOST_TINT = new THREE.Color();
/** A stable pseudo-random number in [0, 1) for a tile, so a map always looks the same. */
const hash = (x, z, salt = 0) => {
  const n = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

// Low walls keep figures behind them visible from the isometric angle.
const WALL_HEIGHT = 0.55;

// Rules 11: raised ledges (`grid.high`) stand this much over the floor; overlays and figures on
// them are lifted by `liftAt`. Rules 12: ground `grid.heights` steps up stands STEP a step.
export const LEDGE = 0.2;
export const STEP = 0.3;
let ledges = new Map(); // tile key -> how far over the floor it stands
// While a room builds itself (Board.rise), each tile's offset below its place: figures and
// overlays read it through liftAt, so they ride up with their tile.
const rising = new Map();
export const liftAt = (x, z) => {
  const k = key(Math.round(x), Math.round(z));
  return (ledges.get(k) ?? 0) + (rising.get(k) ?? 0);
};
/** The ledge's height alone, for what is placed once and registered with its tile (rise moves it). */
const ledgeAt = (x, z) => ledges.get(key(Math.round(x), Math.round(z))) ?? 0;

// A room building itself: how far below the tiles start, how long each takes to rise, and how
// much later each tile starts per tile of distance from where the party stands.
const RISE_DROP = 0.9;
const RISE_MS = 300;
const RISE_STEP_MS = 24;
const RISE_MAX_DELAY = 450;
/** Ease out with a small overshoot, so a tile settles into place. */
const settle = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

/** The colour of each area spell's rune circle. */
export const RUNE_COLORS = {
  fireball: 0xff8a2a, iceStorm: 0x9fd4ff, shatter: 0xb98cff, entangle: 0x7ed35a,
  callLightning: 0xcfe0ff, fogCloud: 0xc8d0dc, grease: 0xd8c060,
};

let runeMap = null;
/** A circle of runes: two rings, a star between them and marks around the band (white, tinted). */
function runes() {
  if (runeMap) return runeMap;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.translate(256, 256);
  g.strokeStyle = '#fff';
  g.fillStyle = '#fff';
  g.lineCap = 'round';
  const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); };
  ring(246, 7);
  ring(204, 4);
  ring(120, 3);
  // A seven-pointed star inside the inner band.
  g.lineWidth = 3;
  g.beginPath();
  for (let i = 0; i <= 7; i++) {
    const a = (i * 3 * Math.PI * 2) / 7 - Math.PI / 2;
    if (i === 0) g.moveTo(Math.cos(a) * 200, Math.sin(a) * 200);
    else g.lineTo(Math.cos(a) * 200, Math.sin(a) * 200);
  }
  g.stroke();
  // Angular marks round the band between the outer rings.
  let seed = 31;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const n = 18;
  g.lineWidth = 4;
  for (let i = 0; i < n; i++) {
    g.save();
    g.rotate((i / n) * Math.PI * 2);
    g.translate(0, -225);
    g.beginPath();
    g.moveTo(0, -12);
    g.lineTo(0, 12);
    const k = Math.floor(rnd() * 4);
    if (k === 0) { g.moveTo(-8, -6); g.lineTo(8, 6); }
    if (k === 1) { g.moveTo(0, -4); g.lineTo(9, -12); g.moveTo(0, 4); g.lineTo(-9, 12); }
    if (k === 2) { g.moveTo(-8, 0); g.lineTo(8, 0); }
    if (k === 3) { g.moveTo(0, -12); g.lineTo(8, -4); }
    g.stroke();
    g.restore();
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 - Math.PI / 2;
    g.beginPath();
    g.arc(Math.cos(a) * 162, Math.sin(a) * 162, 7, 0, Math.PI * 2);
    g.fill();
  }
  runeMap = new THREE.CanvasTexture(c);
  runeMap.anisotropy = 4;
  return runeMap;
}

/** A reusable set of flat tile overlays sharing one InstancedMesh. */
const _tileM4 = new THREE.Matrix4();
const _tmpCol = new THREE.Color();
const _tmpInstCol = new THREE.Color();
const _tmpM4 = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const ZERO_M16 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1];

function disposeObj(obj) {
  obj.removeFromParent();
  obj.traverse((o) => {
    if (!o.geometry?.userData?.shared) o.geometry?.dispose();
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) if (m && !m.userData?.shared) m.dispose();
  });
}

class TileLayer {
  constructor(parent, material, size = 0.9, y = 0.012) {
    this.parent = parent;
    this.material = material;
    this.geometry = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2);
    this.y = y;
    this.last = [];
    this.mesh = null;
    this.cap = 0;
  }

  get count() {
    return this.mesh?.visible ? this.mesh.count : 0;
  }

  set(tiles) {
    this.last = tiles;
    if (!tiles.length) {
      if (this.mesh) {
        this.mesh.count = 0;
        this.mesh.visible = false;
      }
      return;
    }
    if (!this.mesh || tiles.length > this.cap) {
      const cap = Math.max(16, tiles.length, this.cap * 2);
      if (this.mesh) {
        this.parent.remove(this.mesh);
        this.mesh.dispose();
      }
      this.mesh = new THREE.InstancedMesh(this.geometry, this.material, cap);
      this.mesh.renderOrder = 2;
      this.mesh.frustumCulled = false;
      this.mesh.raycast = () => {};
      this.mesh.userData.noAO = true;
      this.mesh.userData.noReflect = true;
      this.parent.add(this.mesh);
      this.cap = cap;
    }
    this.mesh.visible = true;
    this.mesh.count = tiles.length;
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      _tileM4.makeTranslation(t.x, this.y + liftAt(t.x, t.z), t.z);
      this.mesh.setMatrixAt(i, _tileM4);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear() {
    if (this.last.length) this.set([]);
  }
}

const sharedGeo = (g) => { g.userData.shared = true; return g; };
const DEBRIS_GEO = sharedGeo(new THREE.BoxGeometry(1, 1, 1));
const TOP_GEO = sharedGeo(new THREE.PlaneGeometry(0.99, 0.99).rotateX(-Math.PI / 2));
const PLANK_GEO = sharedGeo(new THREE.BoxGeometry(0.46, 0.02, 0.2));

/** Rules 12: a wooden ladder `tall` high, leaning on a cliff's face (its foot at the origin, facing +z). */
function ladderMesh(tall) {
  const wood = mat(0x6b4a2c, { roughness: 0.85 });
  const g = new THREE.Group();
  for (const side of [-0.18, 0.18]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, tall + 0.12, 0.04), wood);
    rail.position.set(side, (tall + 0.12) / 2, -0.05);
    rail.castShadow = true;
    g.add(rail);
  }
  for (let y = 0.1; y < tall; y += 0.13) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 0.03), wood);
    rung.position.set(0, y, -0.05);
    g.add(rung);
  }
  return g;
}

// Ambient occlusion, baked: a dark strip on the floor along the foot of each wall and ledge,
// darkest at the stone. Drawn once with the room, under the highlights; no cost per frame.
const AO_DEPTH = 0.55; // how far into the tile the shade reaches
const AO_GEO = sharedGeo(new THREE.PlaneGeometry(1, AO_DEPTH).rotateX(-Math.PI / 2));
let aoMat = null;
function aoMaterial() {
  if (aoMat) return aoMat;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const g = c.getContext('2d');
  for (let y = 0; y < 64; y++) {
    const t = 1 - y / 63; // 1 at the wall (the canvas top), 0 at the far edge
    g.fillStyle = `rgba(0,0,0,${(0.72 * t ** 1.7).toFixed(3)})`;
    g.fillRect(0, y, 4, 1);
  }
  const map = new THREE.CanvasTexture(c);
  aoMat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  return aoMat;
}
const matCache = new Map();
const mat = (color, opts = {}) => {
  const k = `${color}|${JSON.stringify(opts)}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...opts }));
  return matCache.get(k);
};

/**
 * Wall spots for torches: walls facing the camera (floor at +x or +z) and
 * at least 5 tiles apart, at most 7 torches.
 */
function torchSpots(grid) {
  const spots = [];
  for (let z = 0; z < grid.height; z++) {
    for (let x = 0; x < grid.width; x++) {
      if (!grid.isWall(x, z)) continue;
      const dir = [[0, 1], [1, 0]].find(([dx, dz]) =>
        grid.inBounds(x + dx, z + dz) && !grid.isWall(x + dx, z + dz) && !grid.doors.has(key(x + dx, z + dz)));
      if (!dir) continue;
      if (spots.some((s) => Math.max(Math.abs(s.x - x), Math.abs(s.z - z)) < 5)) continue;
      spots.push({ x, z, dx: dir[0], dz: dir[1] });
      if (spots.length === 7) return spots;
    }
  }
  return spots;
}

/** How bright a tile the heroes saw before, but can't see now, is drawn. */
const REMEMBERED = 0.3;
// A dark area's tiles in sight are drawn dimmer, so the heroes' torches (UnitView.carryTorch)
// make a warm pool with a visible edge.
const DARK_SEEN = 0.62;
/** How see-through a wall gets when it stands in front of someone. */
const FADED = 0.28;

/** Walls facing the camera for banners: away from torches and from each other, up to 5. */
function bannerSpots(grid, torches) {
  const spots = [];
  for (let z = 0; z < grid.height; z++) {
    for (let x = 0; x < grid.width; x++) {
      if (!grid.isWall(x, z) || hash(x, z, 3) > 0.5) continue;
      const dir = [[0, 1], [1, 0]].find(([dx, dz]) =>
        grid.inBounds(x + dx, z + dz) && !grid.isWall(x + dx, z + dz) && !grid.doors.has(key(x + dx, z + dz)));
      if (!dir) continue;
      // only along a straight run, so the banner hangs on a flat face
      const along = dir[0] ? [0, 1] : [1, 0];
      if (!grid.isWall(x + along[0], z + along[1]) || !grid.isWall(x - along[0], z - along[1])) continue;
      if ([...torches, ...spots].some((s) => Math.max(Math.abs(s.x - x), Math.abs(s.z - z)) < 3)) continue;
      spots.push({ x, z, dx: dir[0], dz: dir[1] });
      if (spots.length === 5) return spots;
    }
  }
  return spots;
}

const WATER_GEO = sharedGeo(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));

/**
 * Ripples for shallow water: a tileable normal map (sine waves of whole periods, so tile meets
 * tile), shared by every water tile and scrolled by the board's tick, so the torchlight glints
 * on moving water.
 */
let ripples = null;
function rippleMap() {
  if (ripples) return ripples;
  const N = 128;
  const h = (x, y) => {
    const u = (x / N) * Math.PI * 2;
    const v = (y / N) * Math.PI * 2;
    return Math.sin(u * 2 + Math.sin(v) * 0.9) * 0.6 + Math.sin(v * 2 + u) * 0.4 + Math.sin((u - v) * 3) * 0.12;
  };
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * 4;
      const dy = (h(x, y + 1) - h(x, y - 1)) * 4;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * N + x) * 4;
      img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  ripples = new THREE.CanvasTexture(c);
  ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
  return ripples;
}
let waterMat = null;
const waterMaterial = () => (waterMat ??= new THREE.MeshStandardMaterial({
  color: 0x1c4a5e, transparent: true, opacity: 0.78, roughness: 0.12, metalness: 0.2, emissive: 0x08202c,
  normalMap: rippleMap(), normalScale: new THREE.Vector2(0.35, 0.35), depthWrite: false,
}));

/** Per-tile water brightness: brighter in the shallows at the shore, deeper in the pool's middle. */
function waterTileColor(grid, x, z) {
  let n = 0;
  for (const [dx, dz] of DIRS4) if (grid.water.has(key(x + dx, z + dz))) n++;
  const deep = n / 4; // 0 isolated shore .. 1 surrounded by water
  const light = 1.32 - deep * 0.52;
  return new THREE.Color(light * 0.94, light, light * 0.98);
}

let shoreMap = null;
/** A soft pale line, brightest at its top edge: where the water laps at the stone. */
function shoreTexture() {
  if (shoreMap) return shoreMap;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 16;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 16);
  grad.addColorStop(0, 'rgba(220,235,240,0.9)');
  grad.addColorStop(0.35, 'rgba(200,220,230,0.35)');
  grad.addColorStop(1, 'rgba(200,220,230,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 16);
  shoreMap = new THREE.CanvasTexture(c);
  shoreMap.colorSpace = THREE.SRGBColorSpace;
  return shoreMap;
}
const SHORE_GEO = sharedGeo(new THREE.PlaneGeometry(1, 0.16).rotateX(-Math.PI / 2).translate(0, 0, 0.08));
// The lower hall of a room on two floors: a cool shadow over its floor.
const LOWER_MAT = new THREE.MeshBasicMaterial({ color: 0x061224, transparent: true, opacity: 0.5, depthWrite: false });
// A chasm's sides: a rock face wherever the hole meets solid ground (none between two chasm
// tiles, so a wide chasm is one pit), fading into black with depth (vertex colours, darkest at
// the bottom), over a layer of cold mist and a black floor far down.
const SHAFT_DEPTH = 2.2;
const SHAFT_GEO = sharedGeo(new THREE.PlaneGeometry(1, SHAFT_DEPTH));
{
  const pos = SHAFT_GEO.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    // 1 at the rim, 0 at the bottom. Clamped: a negative base would make NaN, which the glow's
    // blur spreads over the whole screen.
    const k = Math.max(0, pos.getY(i) / SHAFT_DEPTH + 0.5) ** 1.6;
    col.set([k, k, k], i * 3);
  }
  SHAFT_GEO.setAttribute('color', new THREE.BufferAttribute(col, 3));
}
// The same rough rock as under the room's edge (bedrock.js), at the same scale: half a texture
// a tile across.
{
  const uv = SHAFT_GEO.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * SHAFT_DEPTH * 0.5);
}
let shaftMat = null;
const shaftMaterial = () => (shaftMat ??= new THREE.MeshStandardMaterial({ color: 0x9a8c80, map: rockTexture(), bumpMap: rockTexture(), bumpScale: 3, roughness: 1, vertexColors: true }));
const CHASM_GLOWS = [0x4a6aa0, 0x3d8a5e, 0x7a54b8, 0xb87c38, 0xd9562e, 0x4ea6e0]; // per-Act chasm up-glow
const GOD_RAY_COLORS = [0x9fb4ff, 0x98cca8, 0xb8a2ff, 0xf0c888, 0xff9b7a, 0xa8d6ff]; // per-Act light shafts
const COIN_GEO = new THREE.CylinderGeometry(0.052, 0.052, 0.015, 10);
COIN_GEO.userData.shared = true;
const GOD_RAY_GEO = new THREE.CylinderGeometry(0.24, 0.52, 4.0, 14, 1, true);
GOD_RAY_GEO.translate(0, 2.0, 0);
GOD_RAY_GEO.userData.shared = true;
let godRayMap = null;
function godRayTex() {
  if (godRayMap) return godRayMap;
  const c = document.createElement('canvas');
  c.width = 16; c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.82, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 64);
  godRayMap = new THREE.CanvasTexture(c);
  return godRayMap;
}
let chasmGlowMap = null;
function chasmGlowTex() {
  if (chasmGlowMap) return chasmGlowMap;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const rad = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  rad.addColorStop(0, 'rgba(255,255,255,0.95)');
  rad.addColorStop(0.55, 'rgba(255,255,255,0.38)');
  rad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 64, 64);
  chasmGlowMap = new THREE.CanvasTexture(c);
  return chasmGlowMap;
}
const CHASM_FLOOR = new THREE.MeshBasicMaterial({ color: 0x000000 });

/** Cracked floor (rules 6): a dark web of splits over the tile, drawn once and shared. */
let crackMat = null;
function crackMaterial() {
  if (crackMat) return crackMat;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = '#000';
  g.lineCap = 'round';
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const crack = (x, y, a, len, w) => {
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 0; i < 6 && len > 0; i++) {
      a += (r() - 0.5) * 0.9;
      x += Math.cos(a) * len / 6; y += Math.sin(a) * len / 6;
      g.lineTo(x, y);
      if (r() < 0.3 && w > 1.5) crack(x, y, a + (r() < 0.5 ? 1 : -1), len * 0.45, w * 0.6);
    }
    g.stroke();
  };
  for (let i = 0; i < 5; i++) crack(64, 64, (i / 5) * Math.PI * 2 + r(), 52 + r() * 14, 4);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  crackMat = new THREE.MeshBasicMaterial({ color: 0x0c0806, map, transparent: true, opacity: 0.85, depthWrite: false, alphaTest: 0.02 });
  return crackMat;
}

const overlay = (color, opacity) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

/**
 * A patterned overlay: diagonal stripes (Ice Storm's frost), a crosshatch (melee reach), dots
 * (ranged reach) or ripples (a foe heard out of sight). Patterns read on any floor, can't be mistaken for the solid move,
 * attack and heal highlights drawn over them, and tell melee from ranged without colour.
 */
function stripes(color, opacity, width, pattern = 'stripes') {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = g.fillStyle = '#fff';
  g.lineWidth = width;
  if (pattern === 'ripples') {
    g.setLineDash([7, 5]);
    for (const r of [10, 19, 28]) {
      g.globalAlpha = 1 - r / 40;
      g.beginPath();
      g.arc(32, 32, r, 0, Math.PI * 2);
      g.stroke();
    }
  } else if (pattern === 'spikes') { // caltrops: little four-pointed stars
    for (const [x, y] of [[14, 16], [40, 12], [26, 34], [52, 38], [12, 50], [42, 54]]) {
      g.beginPath();
      g.moveTo(x - 5, y); g.lineTo(x + 5, y);
      g.moveTo(x, y - 5); g.lineTo(x, y + 5);
      g.moveTo(x - 3, y - 3); g.lineTo(x + 3, y + 3);
      g.stroke();
    }
  } else if (pattern === 'slick') { // rules 10: Grease, glossy dark blots
    g.globalAlpha = 0.55;
    g.fillRect(0, 0, 64, 64);
    g.globalAlpha = 1;
    for (const [x, y, r] of [[18, 20, 12], [44, 16, 9], [36, 42, 14], [12, 50, 8], [56, 54, 7]]) {
      g.beginPath();
      g.ellipse(x, y, r, r * 0.7, 0.4, 0, Math.PI * 2);
      g.fill();
    }
  } else if (pattern === 'cracks') { // rules 10: a cracked ceiling's shadow, jagged lines from the middle
    const shade = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    shade.addColorStop(0, 'rgba(255,255,255,0.45)');
    shade.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = shade;
    g.fillRect(0, 0, 64, 64);
    for (const [x, y, a, b] of [[32, 32, 6, 8], [32, 32, 58, 20], [32, 32, 20, 60], [32, 32, 54, 56], [32, 32, 10, 40]]) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo((x + a) / 2 + 5, (y + b) / 2 - 4);
      g.lineTo(a, b);
      g.stroke();
    }
  } else if (pattern === 'dots') {
    for (let x = 8; x < 64; x += 16) {
      for (let y = 8; y < 64; y += 16) {
        g.beginPath();
        g.arc(x, y, width, 0, Math.PI * 2);
        g.fill();
      }
    }
  } else {
    for (let i = -64; i <= 128; i += 16) {
      g.beginPath();
      g.moveTo(i, 64);
      g.lineTo(i + 64, 0);
      g.stroke();
      if (pattern === 'crosshatch') {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i + 64, 64);
        g.stroke();
      }
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, depthWrite: false });
}

/** Melee and ranged reach. The colour-blind pair (Okabe–Ito purple and yellow) differs in
 * brightness as well as hue, so it reads with any kind of colour blindness. */
export const THREAT_COLORS = {
  normal: { melee: 0xff2a1a, ranged: 0xffb347 },
  colorblind: { melee: 0xcc79a7, ranged: 0xf0e442 },
};

const POOL_BOUNCE = new THREE.Color(0x4a8ad8);

/** Each pool of water (joined tiles of '~'): its middle, the tile key there and how far its light reaches. */
function poolsOf(grid) {
  const left = new Set(grid.water ?? []);
  const pools = [];
  for (const start of [...left]) {
    if (!left.has(start)) continue;
    const todo = [start];
    left.delete(start);
    const tiles = [];
    while (todo.length) {
      const k = todo.pop();
      tiles.push(k.split(',').map(Number));
      const [x, z] = tiles.at(-1);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = key(x + dx, z + dz);
        if (left.has(n)) { left.delete(n); todo.push(n); }
      }
    }
    const x = tiles.reduce((a, t) => a + t[0], 0) / tiles.length;
    const z = tiles.reduce((a, t) => a + t[1], 0) / tiles.length;
    const mid = tiles.reduce((b, t) => (Math.hypot(t[0] - x, t[1] - z) < Math.hypot(b[0] - x, b[1] - z) ? t : b));
    pools.push({ x, z, k: key(mid[0], mid[1]), reach: 1.4 + Math.sqrt(tiles.length) * 0.7 });
  }
  return pools.slice(0, 4);
}

export class Board {
  constructor(grid, stage, { act = 0 } = {}) {
    this.grid = grid;
    this.act = act;
    this.group = new THREE.Group();

    const floorGeo = new THREE.BoxGeometry(0.98, 0.2, 0.98);
    const floorMats = [
      new THREE.MeshStandardMaterial({ color: 0x4b423a, roughness: 0.95, userData: { grain: 'floor' } }),
      new THREE.MeshStandardMaterial({ color: 0x433a33, roughness: 0.95, userData: { grain: 'floor' } }),
    ];
    const wallGeo = new THREE.BoxGeometry(1, WALL_HEIGHT, 1);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x6f6862, roughness: 0.9, userData: { grain: 'wall' } });
    const capGeo = new THREE.BoxGeometry(1.02, 0.08, 1.02);
    const capMat = new THREE.MeshStandardMaterial({ color: 0x86807a, roughness: 0.85 });

    // Fog of war: every tile keeps its own materials so it can be dimmed on its own,
    // or shares an InstancedMesh whose instanceColor carries the tile's brightness.
    // f = current brightness (0 unseen, REMEMBERED, 1 in view), eased toward `target`.
    this.cells = new Map();
    this.explored = new Set();
    this.fogDirty = false;
    this.walls = [];
    this.fadeSources = null; // () => [{x, z}]: figures that walls should not hide
    this._batches = new Map();
    this.instMeshes = [];
    this.instShores = [];

    this.kit = kitReady();
    for (let z = 0; z < grid.height; z++) {
      for (let x = 0; x < grid.width; x++) {
        if (this.kit) {
          if (grid.isWall(x, z)) this.addKitWall(x, z);
          else if (grid.chasms.has(key(x, z))) continue; // drawn below
          else if (!grid.stairs.some((s) => s.x === x && s.z === z) && !grid.links.has(key(x, z))) this.addKitFloor(x, z);
          continue;
        }
        if (grid.isWall(x, z)) {
          const wall = new THREE.Mesh(wallGeo, wallMat);
          wall.position.set(x, WALL_HEIGHT / 2 - 0.1, z);
          wall.castShadow = wall.receiveShadow = true;
          const cap = new THREE.Mesh(capGeo, capMat);
          cap.position.set(x, WALL_HEIGHT - 0.06, z);
          cap.receiveShadow = true;
          this.group.add(wall, cap);
          this.addToCell(x, z, wall, cap);
          ditherable(wall.material);
          ditherable(cap.material);
          this.walls.push({ x, z, meshes: [wall, cap], opacity: 1 });
        } else if (!grid.chasms.has(key(x, z)) && !grid.stairs.some((s) => s.x === x && s.z === z) && !grid.links.has(key(x, z))) {
          const tile = new THREE.Mesh(floorGeo, floorMats[(x + z) % 2]);
          tile.position.set(x, -0.1, z);
          tile.receiveShadow = true;
          this.group.add(tile);
          this.addToCell(x, z, tile);
        }
      }
    }

    // Rules 11: a raised ledge, a block of dressed stone over the floor (rules 12: a step of
    // STEP for each of its heights, a course of stone each, and a ladder up each cliff that has one).
    ledges = new Map(grid.heights?.size ? [...grid.heights].map(([k, h]) => [k, h * STEP]) : [...grid.high ?? []].map((k) => [k, LEDGE]));
    this.raised = []; // the blocks, which take a click on their top (pickables)
    // Cut stone (stone.js): a texture a course on the sides, worn flags on top; the vertex
    // colours darken it toward its foot. Each course is a step (a rules-11 ledge is one).
    const side = new THREE.MeshStandardMaterial({ map: stoneSide(), bumpMap: stoneSide(), bumpScale: 2, roughness: 0.93, vertexColors: true });
    const flags = new THREE.MeshStandardMaterial({ map: stoneTop(), bumpMap: stoneTop(), bumpScale: 1.5, roughness: 0.88 });
    const geos = new Map();
    for (const [k, top] of ledges) {
      const [x, z] = k.split(',').map(Number);
      const steps = Math.max(1, Math.round(top / (top === LEDGE ? LEDGE : STEP)));
      if (!geos.has(top)) geos.set(top, stoneBlock(top, steps));
      _tmpM4.makeTranslation(x, top / 2, z);
      this.queueInst(`raised:${top}`, x, z, geos.get(top), side, _tmpM4, {
        castShadow: true, receiveShadow: true, pickable: true, tile: { x, z }, notFloor: true,
      });
      _tmpM4.makeTranslation(x, top + 0.002, z);
      this.queueInst('raised-cap', x, z, TOP_GEO, flags, _tmpM4, {
        receiveShadow: true, pickable: true, tile: { x, z }, notFloor: true,
      });
    }
    for (const [k, to] of grid.ladders ?? []) {
      const [x, z] = k.split(',').map(Number);
      for (const t of to) {
        if (ledgeAt(t.x, t.z) <= ledgeAt(x, z)) continue; // drawn once, from its foot
        const ladder = ladderMesh(ledgeAt(t.x, t.z) - ledgeAt(x, z));
        ladder.position.set((x + t.x) / 2, ledgeAt(x, z), (z + t.z) / 2);
        ladder.rotation.y = Math.atan2(t.x - x, t.z - z);
        this.group.add(ladder);
        this.addToCell(x, z, ladder);
        // A worn plank on the lip where the ladder's top rests, scuffed by boots.
        const plank = new THREE.Mesh(PLANK_GEO, mat(0x5a3e25, { roughness: 0.9 }));
        plank.position.set(x + (t.x - x) * 0.62, ledgeAt(t.x, t.z) + 0.012, z + (t.z - z) * 0.62);
        plank.rotation.y = ladder.rotation.y;
        plank.receiveShadow = true;
        this.group.add(plank);
        this.addToCell(t.x, t.z, plank);
      }
    }

    this.torchDim = 1; // the torches gutter for a moment as the lair shakes (lairShake)
    this.motes = new Motes(this.group); // embers and dust over the fires, grit into chasms (motes.js)
    this.atmosphere = new Atmosphere(this.group, grid, act); // per-Act ambient dust, spores, wisps, sand, embers or snow
    this.ao = new Map(); // tile key -> its strips of shade
    for (let z = 0; z < grid.height; z++) for (let x = 0; x < grid.width; x++) this.addAO(x, z);

    // Shallow water: a dark, glossy instanced sheet over every water tile (1 draw call total).
    const shoreMat = new THREE.MeshBasicMaterial({ map: shoreTexture(), transparent: true, depthWrite: false, opacity: 0.5 });
    for (const k of grid.water) {
      const [x, z] = k.split(',').map(Number);
      _tmpM4.makeTranslation(x, 0.035, z);
      this.queueInst('water', x, z, WATER_GEO, waterMaterial(), _tmpM4, {
        receiveShadow: true, notFloor: true, noAO: true, noReflect: true, color: waterTileColor(grid, x, z),
      });
      // A pale line where the water meets dry stone, lapping in and out (the board's tick).
      for (const [dx, dz] of DIRS4) {
        if (grid.water.has(key(x + dx, z + dz))) continue;
        _tmpPos.set(x + dx * 0.5, 0.037, z + dz * 0.5);
        _tmpQuat.setFromAxisAngle(_tmpScale.set(0, 1, 0), Math.atan2(-dx, -dz));
        _tmpScale.set(1, 1, 1);
        _tmpM4.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.queueInst('shore', x, z, SHORE_GEO, shoreMat, _tmpM4, { shorePhase: (x + z) * 0.7, notFloor: true, noAO: true, noReflect: true });
      }
    }

    // A room on two floors: the lower hall lies in a cooler shadow, and a flight of steps leads
    // down at each '[' and up at each ']', both toward the stair at the other end.
    for (const k of grid.lower) {
      if (grid.links.has(k)) continue;
      const [x, z] = k.split(',').map(Number);
      _tmpM4.makeTranslation(x, 0.006, z);
      this.queueInst('lower-shade', x, z, WATER_GEO, LOWER_MAT, _tmpM4, { noAO: true, noReflect: true });
    }
    this.flushInstanced();
    this.ghost = { which: null, k: 0, target: 0 }; // the floor a figure leaves by the stairs (focusFloor)
    this.flights = new Map(); // key -> { dx, dz, down }: which way each flight of steps runs
    for (const { down, up } of grid.stairways) {
      this.addFlight(down, up, true, grid);
      this.addFlight(up, down, false, grid);
    }

    // Chasms: a black shaft with rough rock walls dropping out of sight, lit from below by each Act's abyssal glow.
    const chasmColor = CHASM_GLOWS[act] ?? CHASM_GLOWS[0];
    this.chasmMistMat = new THREE.MeshBasicMaterial({ color: chasmColor, transparent: true, opacity: 0.36, depthWrite: false });
    this.chasmMistMat.userData.shared = true;
    this.chasmGlowMat = new THREE.MeshBasicMaterial({
      color: chasmColor, map: chasmGlowTex(), transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.chasmGlowMat.userData.shared = true;
    this.godRayMat = new THREE.MeshBasicMaterial({
      color: GOD_RAY_COLORS[act] ?? GOD_RAY_COLORS[0], map: godRayTex(), transparent: true, opacity: 0.14,
      depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    this.godRayMat.userData.shared = true;
    this.ceilingRays = new Map();
    for (const k of grid.chasms) {
      const [x, z] = k.split(',').map(Number);
      this.addShaft(x, z);
    }

    // The rock the room stands on, falling away into the dark round its edge (bedrock.js).
    this.bedrock = new Bedrock(this, act);
    this.flushInstanced();
    this.hangings = new Hangings(this); // chains, a chandelier, roots and webs from the dark above (hangings.js)

    // Cracked floor (rules 6; the Game clears grid.cracks for older fights).
    this.cracks = new Map();
    for (const c of grid.cracks.values()) {
      const decal = new THREE.Mesh(WATER_GEO, crackMaterial());
      decal.position.set(c.x, 0.012, c.z);
      decal.rotation.y = ((c.x * 7 + c.z * 3) % 4) * (Math.PI / 2);
      this.group.add(decal);
      this.addToCell(c.x, c.z, decal);
      this.cracks.set(key(c.x, c.z), decal);
    }

    this.wisps = new Wisps(this, ledgeAt); // dark smoke at the edge of the unexplored (wisps.js)
    this.marks = new Marks(this, ledgeAt); // soot, charring and remains (marks.js)
    this.tracks = new Tracks(this, ledgeAt); // wet and bloody footprints (tracks.js)
    this.scars = new Scars(this, ledgeAt); // soot and cracks on the walls (scars.js)
    this.arrows = new Arrows(this, ledgeAt); // missed shots stuck where they struck (arrows.js)
    this.torches = [];
    const torches = torchSpots(grid);
    this.banners = [];
    for (const spot of torches) this.addTorch(spot);
    const banners = this.kit ? bannerSpots(grid, torches) : [];
    for (const spot of banners) this.addBanner(spot);
    this.decorAvoid = [...torches, ...banners]; // the wall dressing keeps clear of these (dressWalls)

    this.doors = new Map();
    for (const d of grid.doors.values()) this.doors.set(key(d.x, d.z), { ...this.addDoor(d), opened: d.open });
    this.candles = [];
    this.graves = []; // Grave mode's candles by the dead (graveCandle)
    this.braziers = new Map();
    this.pickables = [...this.raised]; // props the mouse can click (chests, braziers, levers, raised ground), tagged with userData.tile
    this.levers = new Map();
    for (const p of grid.props.values()) this.addProp(p);
    this.gates = [...grid.gates.values()].map((g) => this.addGate(g));
    this.chests = new Map();
    for (const c of grid.chests.values()) this.chests.set(key(c.x, c.z), this.addChest(c));
    this.life = new Life(this, ledgeAt); // banners and cobwebs stirring, drips, a rat (life.js)
    this.critters = new Critters(this, liftAt); // bats, ceiling dust, a wall spider as a round begins
    this.moths = new Moths(this, this.torches, liftAt); // moths round the wall lights, steam off the water (moths.js)
    this.glowcaps = new Glowcaps(this, liftAt, this.act); // glowing mushrooms or ice crystals by the walls (glowcaps.js)
    this.water = new Water(this, liftAt); // light off the pools, rings and splashes where figures wade (water.js)
    this.weather = new Weather(this, liftAt, this.act); // snow, spores or seeping drips by act (weather.js)
    this.pools = poolsOf(grid); // each pool's middle, for its cool bounce light
    this.clutter = new Clutter(this, liftAt); // pebbles, bones and shards, kicked and blown aside (clutter.js)
    this.coins = new Coins(this, liftAt);
    this.sparkle = new Sparkle(this, liftAt); // treasure in sight glints now and then // gold a slain monster spills, gathered when the fight is won (coins.js)
    this.traps = new Map();
    for (const s of grid.stairs) this.stairs = this.addStairs(s);

    // An area spell's circle of runes on the floor where it will land (preview and monster casts).
    this.runes = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: runes(), transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }),
    );
    this.runes.renderOrder = 3;
    this.runes.visible = false;
    this.group.add(this.runes);
    this.tick = (t, dt) => {
      if (this.fogDirty) this.tickFog(dt);
      if (this.fadeSources) this.tickFade(dt);
      if (this.fadeSources && this.stage && this.hangings.tick(t, dt, this.stage.camera, this.fadeSources())) this.fading = true;
      if (this.fogDirty || this.fading) keepAwake(100); // fog and walls easing in and out
      // Flames waver and their light flickers and sways; reduced motion keeps them steady.
      const sway = calm() ? 0 : 1;
      flameTime.value = t;
      const cam = this.stage?.camera;
      for (const { light, seed, cell, flame, size, home } of this.torches) {
        const a = Math.sin(t * 9 + seed);
        const b = Math.sin(t * 23 + seed * 2);
        light.intensity = (5.5 + (a * 0.6 + b * 0.4) * sway) * cell.f * this.torchDim;
        light.position.set(home.x + Math.sin(t * 5.3 + seed) * 0.05 * sway, home.y + b * 0.03 * sway, home.z + Math.cos(t * 4.1 + seed) * 0.05 * sway);
        flame.scale.set((1 + b * 0.08 * sway) * size, (1.5 + a * 0.22 * sway) * size, (1 + b * 0.08 * sway) * size);
        if (cam) flame.quaternion.copy(cam.quaternion); // the card faces the camera
      }
      for (const { flame, seed } of this.graves) {
        flame.scale.set(0.55, 0.8 + Math.sin(t * 13 + seed) * 0.08 * sway, 0.55);
        if (cam) flame.quaternion.copy(cam.quaternion);
      }
      if (this.tongues) {
        for (const list of this.tongues.values()) {
          for (const { flame, seed, size } of list) {
            const a = Math.sin(t * 11 + seed) * 0.5 + Math.sin(t * 27 + seed * 3) * 0.3;
            flame.scale.set(size * (1 + a * 0.06 * sway), size * (1.1 + a * 0.25 * sway), size);
            if (cam) flame.quaternion.copy(cam.quaternion);
          }
        }
      }
      for (const b of this.braziers.values()) {
        if (!b.lit) continue;
        b.light.intensity = (3 + (Math.sin(t * 8 + b.seed) * 0.5 + Math.sin(t * 19 + b.seed) * 0.3) * sway) * b.cell.f * this.torchDim;
        b.coals.material.emissiveIntensity = 1.6 * b.cell.f; // no glow from a room not yet seen
      }
      this.tickBounce(t, sway);
      if (this.fireLit) this.fire.material.opacity = 0.42 + Math.sin(t * 6) * 0.08 + Math.sin(t * 15) * 0.05; // under the flames (setTongues)
      if (this.stairs?.lit) this.stairs.light.intensity = 3 + Math.sin(t * 3) * 0.8;
      this.motes.tick(t, dt);
      this.atmosphere.tick(t, dt);
      if (this.chasmGlowMat && !calm()) this.chasmGlowMat.opacity = 0.26 + 0.09 * Math.sin(t * 1.4);
      if (this.godRayMat && !calm()) this.godRayMat.opacity = 0.12 + 0.035 * Math.sin(t * 0.9);
      if (ripples && sway) ripples.offset.set(t * 0.025, t * 0.016); // the water's ripples drift
      if (sway && this.instShores.length) {
        const dirtyShores = new Set();
        for (const s of this.instShores) {
          if (s.entry.removed || !s.entry.visible) continue;
          const k = 0.8 + 0.25 * Math.sin(t * 1.3 + s.phase);
          const arr = s.mesh.instanceMatrix.array;
          const o = s.idx * 16;
          arr[o + 8] = s.m16[8] * k;
          arr[o + 9] = s.m16[9] * k;
          arr[o + 10] = s.m16[10] * k;
          dirtyShores.add(s.mesh);
        }
        for (const m of dirtyShores) m.instanceMatrix.needsUpdate = true;
      }
      this.mirror?.tick(t, (x, z) => this.cells.get(key(x, z))?.f ?? 0, this.fogDirty);
      this.clutter?.tick(dt);
      this.sparkle?.tick(performance.now());
      this.wisps.tick(t);
      this.life?.tick(t, dt);
      this.moths?.tick(t);
      this.glowcaps?.tick(t);
      this.weather?.tick(t, dt);
      this.eyes?.tick(t);
      this.water?.tick(t);
      this.haze?.tick(t);
      this.floors?.tick(t);
      this.bedrock?.tick(t, !sway);
      if (this.runes.visible) {
        // Turning slowly and breathing; still under reduced motion.
        this.runes.rotation.y = sway ? t * 0.35 : 0;
        this.runes.material.opacity = (this.runes.userData.alpha ?? 0.8) * (sway ? 0.85 + 0.15 * Math.sin(t * 3) : 1);
      }
    };
    this.haze = new Haze(this); // mist in the chasms and the lower hall, shafts of light (haze.js)
    this.floors = new Floors(this, ledgeAt); // damp by the water, frost, glowing seams (floors.js)
    stage.tickers.add(this.tick);
    this.stage = stage;

    // Invisible ground plane for mouse picking.
    this.pickPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(grid.width, grid.height).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.pickPlane.position.set((grid.width - 1) / 2, 0, (grid.height - 1) / 2);
    this.group.add(this.pickPlane);

    // Highlight layers
    this.reach = new TileLayer(this.group, overlay(0x4aa3ff, 0.3));
    this.path = new TileLayer(this.group, overlay(0xffd36b, 0.55), 0.5, 0.014);
    this.hover = new TileLayer(this.group, overlay(0xffffff, 0.25), 0.96, 0.016);
    this.targets = new TileLayer(this.group, overlay(0xff4a4a, 0.4), 0.92, 0.013);
    this.active = new TileLayer(this.group, overlay(0xffd36b, 0.35), 0.96, 0.011);
    this.cone = new TileLayer(this.group, overlay(0xff8a2a, 0.5), 0.92, 0.015);
    this.teleport = new TileLayer(this.group, overlay(0xb07cff, 0.28), 0.9, 0.012);
    this.danger = new TileLayer(this.group, overlay(0xff3b3b, 0.55), 0.3, 0.017); // provoking steps
    this.allies = new TileLayer(this.group, overlay(0x4ade80, 0.4), 0.92, 0.013); // heal targets
    this.chain = new TileLayer(this.group, overlay(0x38bdf8, 0.5), 0.94, 0.0165); // rules 16: elemental chain preview
    this.chainBadge = null; // floating elemental icon sprite over chain preview
    this.layers = [this.reach, this.path, this.hover, this.targets, this.active, this.cone, this.teleport, this.danger, this.allies, this.chain];
    // Where the monsters could hurt a hero next turn (the Threats toggle). Drawn under the
    // other highlights, and left alone by clearHighlights: main.js sets them on their own.
    this.threatMelee = new TileLayer(this.group, stripes(THREAT_COLORS.normal.melee, 0.6, 4, 'crosshatch'), 0.98, 0.0104);
    this.threatRanged = new TileLayer(this.group, stripes(THREAT_COLORS.normal.ranged, 0.55, 4, 'dots'), 0.98, 0.0102);
    // Only a long-range shot reaches (at disadvantage): smaller, fainter dots.
    this.threatFar = new TileLayer(this.group, stripes(THREAT_COLORS.normal.ranged, 0.3, 2, 'dots'), 0.98, 0.0101);
    // Ice Storm's ground (difficult terrain): frost under everything else.
    this.ice = new TileLayer(this.group, stripes(0xd8f0ff, 0.6, 3), 0.98, 0.0106);
    this.fire = new TileLayer(this.group, overlay(0xff4a10, 0.8), 0.9, 0.0108); // a tipped brazier's coals
    this.caltrops = new TileLayer(this.group, stripes(0xc8c8d4, 0.95, 2.5, 'spikes'), 0.92, 0.0107); // rules 6
    // Rules 10: cracked ceilings (their shadow on the floor), Grease's slick and Fog Cloud's tiles.
    this.cracksAbove = new TileLayer(this.group, stripes(0x140e0a, 0.95, 3.5, 'cracks'), 0.98, 0.0105);
    this.grease = new TileLayer(this.group, stripes(0x5a4408, 0.85, 4, 'slick'), 0.96, 0.0107);
    this.blackIce = new TileLayer(this.group, stripes(0x9fd8ff, 0.55, 4, 'slick'), 0.98, 0.0103); // act six's black ice
    this.fogPuffs = new THREE.Group();
    this.group.add(this.fogPuffs);
    this.rubbleTiles = new Set();
    this.craterTiles = new Set();
    this.bridgeLayer = new TileLayer(this.group, stripes(0xf59e0b, 0.78, 3.2, 'cracks'), 0.96, 0.0112); // rules 27: collapsible chasm bridges
    // The figure a name in the combat log points at (hovered or clicked), over everything.
    this.spot = new TileLayer(this.group, overlay(0xffc93c, 0.7), 0.98, 0.018);
    // Where a foe out of sight was last heard (main.js): faint rings, over the fog.
    this.heard = new TileLayer(this.group, stripes(0xe4e8ff, 1, 4, 'ripples'), 0.96, 0.0109);
    this.eyes = new Eyes(this.group, liftAt); // and a pair of eyes in the fog over it (eyes.js)
  }

  /**
   * The room builds itself: every tile and what stands on it rises into place in a wave out
   * from `from` (where the party stands). Drawn only; nothing waits for it. Reduced motion
   * shows the room at once.
   */
  rise(from) {
    rising.clear();
    this.riseEnds = performance.now();
    if (calm()) return;
    const tiles = [];
    const home = new Set(); // an object in two cells rises with the first
    for (const [k, cell] of this.cells) {
      const [x, z] = k.split(',').map(Number);
      const delay = Math.min(RISE_MAX_DELAY, Math.hypot(x - from.x, z - from.z) * RISE_STEP_MS);
      const objs = [];
      for (const o of cell.objects) {
        if (home.has(o)) continue;
        home.add(o);
        objs.push({ o, y: o.position.y });
      }
      const insts = cell.insts.filter((e) => !e.removed);
      tiles.push({ k, cell, delay, objs, insts });
      rising.set(k, -RISE_DROP);
      for (const { o, y } of objs) o.position.y = y - RISE_DROP;
      if (cell.f > 0.005) {
        for (const e of insts) e.mesh.instanceMatrix.array[e.idx * 16 + 13] = e.baseY - RISE_DROP;
      }
    }
    const dirtyRise = new Set();
    for (const { cell, insts } of tiles) {
      if (cell.f > 0.005) for (const e of insts) dirtyRise.add(e.mesh);
    }
    for (const m of dirtyRise) m.instanceMatrix.needsUpdate = true;
    const layers = Object.values(this).filter((v) => v instanceof TileLayer);
    const total = RISE_MAX_DELAY + RISE_MS;
    this.riseEnds += total; // when the monsters may come on (main.js)
    const id = (this.riseId = (this.riseId ?? 0) + 1);
    keepAwake(total + 100);
    tween(total, (t) => {
      if (this.riseId !== id) return;
      const ms = t * total;
      dirtyRise.clear();
      for (const { k, cell, delay, objs, insts } of tiles) {
        const p = Math.min(1, Math.max(0, (ms - delay) / RISE_MS));
        const off = p >= 1 ? 0 : -RISE_DROP * (1 - settle(p));
        if (off === 0) rising.delete(k);
        else rising.set(k, off);
        for (const { o, y } of objs) o.position.y = y + off;
        if (cell.f > 0.005) {
          for (const e of insts) {
            e.mesh.instanceMatrix.array[e.idx * 16 + 13] = e.baseY + off;
            dirtyRise.add(e.mesh);
          }
        }
      }
      for (const m of dirtyRise) m.instanceMatrix.needsUpdate = true;
      for (const l of layers) if (l.last?.length) l.set(l.last); // the highlights ride up with their tiles
    }, linear).then(() => {
      if (this.riseId !== id) return;
      rising.clear();
      dirtyRise.clear();
      for (const { cell, objs, insts } of tiles) {
        for (const { o, y } of objs) o.position.y = y;
        if (cell.f > 0.005) {
          for (const e of insts) {
            e.mesh.instanceMatrix.array[e.idx * 16 + 13] = e.baseY;
            dirtyRise.add(e.mesh);
          }
        }
      }
      for (const m of dirtyRise) m.instanceMatrix.needsUpdate = true;
      for (const l of layers) if (l.last?.length) l.set(l.last);
    });
  }

  /** The threat colours: red and amber, or purple and yellow for colour-blind players. */
  setThreatColors(colorblind) {
    const c = THREAT_COLORS[colorblind ? 'colorblind' : 'normal'];
    this.threatMelee.material.color.setHex(c.melee);
    this.threatRanged.material.color.setHex(c.ranged);
    this.threatFar.material.color.setHex(c.ranged);
    this.threatMelee.material.opacity = colorblind ? 0.85 : 0.6; // the paler pair needs more ink
    this.threatRanged.material.opacity = colorblind ? 0.7 : 0.55;
    this.threatFar.material.opacity = colorblind ? 0.45 : 0.3;
  }

  /** Frost on the tiles that are difficult terrain (a Set of tile keys). */
  /** Rules 6: the tiles caltrops lie on (the Game's `caltropTiles`, a Map by key), or none. */
  setCaltrops(tiles) {
    this.caltrops.set([...(tiles?.values() ?? [])].map(({ x, z }) => ({ x, z })));
  }

  /** The tiles where a tipped brazier's coals burn (`keys`: tile keys), or none. */
  setFire(keys) {
    this.fire.set([...keys].map((k) => {
      const [x, z] = k.split(',').map(Number);
      return { x, z };
    }));
    this.fireLit = keys.size > 0;
    this.floors?.setSeams(keys);
    this.setTongues(keys);
  }

  /** Low flames licking up off each burning tile (shader cards, flame.js), two or three a tile. */
  setTongues(keys) {
    this.tongues ??= new Map(); // tile key -> [{ flame, seed, size }]
    for (const [k, list] of this.tongues) {
      if (keys.has(k)) continue;
      this.tongues.delete(k);
      const cell = this.cells.get(k);
      for (const { flame } of list) {
        if (cell) {
          cell.objects = cell.objects.filter((o) => o !== flame);
          cell.mats = cell.mats.filter(({ m }) => m !== flame.material);
        }
        this.group.remove(flame);
        flame.material.dispose();
      }
    }
    for (const k of keys) {
      if (this.tongues.has(k)) continue;
      const [x, z] = k.split(',').map(Number);
      const y = ledgeAt(x, z);
      const list = [];
      const n = 2 + ((x * 7 + z * 13) % 2);
      for (let i = 0; i < n; i++) {
        const flame = new THREE.Mesh(FLAME_GEO, flameMaterial(i ? 0xff6a24 : 0xffa04a));
        flame.raycast = () => {};
        flame.position.set(x + (Math.random() - 0.5) * 0.6, y + 0.02, z + (Math.random() - 0.5) * 0.6);
        this.group.add(flame);
        this.addToCell(x, z, flame);
        list.push({ flame, seed: Math.random() * 6.3, size: 2.4 + Math.random() * 1.2 });
      }
      this.tongues.set(k, list);
    }
    keepAwake(300);
  }

  /** Rules 15: the room's spilled oil not yet alight (tile keys). */
  setOil(keys) {
    this.floors?.setOil(keys);
  }

  /**
   * Rules 15: a ceiling about to fall (`tiles`, {x, z}) sheds grit and pebbles until it comes
   * down, or the fight ends: drawn only, none under reduced motion.
   */
  creak(tiles) {
    for (const t of tiles) (this.creaking ??= new Set()).add(key(t.x, t.z));
    if (this.creakTimer || calm()) return;
    const drip = () => {
      this.creakTimer = null;
      if (this.disposed || !this.creaking?.size) return;
      const ks = [...this.creaking];
      const k = ks[Math.floor(Math.random() * ks.length)];
      const [x, z] = k.split(',').map(Number);
      if ((this.cells.get(k)?.f ?? 0) > 0.5) this.sift(x + (Math.random() - 0.5) * 0.6, z + (Math.random() - 0.5) * 0.6, 2.4);
      this.creakTimer = setTimeout(drip, 260 + Math.random() * 380);
    };
    drip();
  }

  /** Rules 10: the cracked ceilings still up (the Game's `ceilings`, a Map of {x, z, fallen}). */
  setCeilings(ceilings) {
    const up = [...(ceilings?.values() ?? [])].filter((c) => !c.fallen);
    if (this.creaking) for (const k of [...this.creaking]) if (!up.some((c) => key(c.x, c.z) === k)) this.creaking.delete(k);
    this.cracksAbove.set(up);
    const want = new Set(up.map((c) => key(c.x, c.z)));
    for (const [k, ray] of [...this.ceilingRays]) {
      if (!want.has(k)) {
        ray.removeFromParent();
        this.ceilingRays.delete(k);
      }
    }
    for (const c of up) {
      const k = key(c.x, c.z);
      if (this.ceilingRays.has(k)) continue;
      const ray = this.makeGodRay(c.x, c.z, 0.85);
      this.ceilingRays.set(k, ray);
    }
  }

  /** Angled shaft of Act-tinted light streaming down into a stairwell or under a cracked ceiling. */
  makeGodRay(x, z, scale = 1) {
    const ray = new THREE.Mesh(GOD_RAY_GEO, this.godRayMat);
    ray.position.set(x, liftAt(x, z) + 0.04, z);
    ray.rotation.set(0.18, 0, -0.22);
    if (scale !== 1) ray.scale.set(scale, 1, scale);
    ray.userData.noAO = true;
    ray.userData.notFloor = true;
    ray.raycast = () => {};
    this.group.add(ray);
    const cell = this.addToCell(x, z, ray);
    cell.applied = null;
    this.fogDirty = true;
    return ray;
  }

  /** Rules 10: the tiles Grease covers (tile keys). */
  setGrease(keys) {
    this.grease.set([...(keys ?? [])].map((k) => {
      const [x, z] = String(k).split(',').map(Number);
      return { x, z };
    }));
  }

  /** Rules 10: Fog Cloud's tiles (a Set of keys): grey puffs that hide what is in them. */
  setFog(keys) {
    const want = new Set(keys ?? []);
    for (const p of [...this.fogPuffs.children]) {
      if (!want.has(p.userData.k)) disposeObj(p);
      else want.delete(p.userData.k);
    }
    const m = mat(0xc8ccd0, { transparent: true, opacity: 0.82, depthWrite: false, roughness: 1 });
    for (const k of want) {
      const [x, z] = k.split(',').map(Number);
      const g = new THREE.Group();
      g.userData.k = k;
      for (let i = 0; i < 3; i++) {
        const r = 0.32 + ((x * 7 + z * 3 + i) % 3) * 0.05;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m);
        puff.scale.y = 0.75;
        puff.position.set((i - 1) * 0.22, 0.28 + (i % 2) * 0.22, ((i * 5 + x) % 3 - 1) * 0.14);
        g.add(puff);
      }
      g.position.set(x, 0, z);
      this.fogPuffs.add(g);
    }
    keepAwake(200);
  }

  /** Rules 10: rubble from a cave-in on each tile (difficult terrain): a few fallen stones. */
  addRubble(tiles) {
    const stone = mat(0x6e6458, { roughness: 1 });
    for (const { x, z } of tiles) {
      const k = key(x, z);
      if (this.rubbleTiles.has(k)) continue;
      this.rubbleTiles.add(k);
      const g = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const s = 0.09 + ((x * 3 + z * 5 + i * 7) % 4) * 0.025;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), stone);
        const a = i * 1.7 + x + z;
        rock.position.set(Math.cos(a) * 0.25, s * 0.6, Math.sin(a) * 0.25);
        rock.rotation.set(a, a * 2, 0);
        rock.castShadow = true;
        g.add(rock);
      }
      g.position.set(x, 0, z);
      this.group.add(g);
      this.addToCell(x, z, g);
    }
    this.fogDirty = true;
  }

  /** Rules 27: highlight collapsible chasm-edge bridge tiles with amber fracture cracks. */
  setFragileBridges(keys) {
    const tiles = [];
    for (const k of keys ?? []) {
      const [x, z] = String(k).split(',').map(Number);
      if (Number.isFinite(x) && Number.isFinite(z)) tiles.push({ x, z });
    }
    this.bridgeLayer.set(tiles);
    keepAwake(160);
  }

  /** Rules 27: collapse a bridge or floor tile into an abyssal chasm mid-fight. */
  collapseTile(x, z) {
    const k = key(x, z);
    this.cracks.delete(k);
    this.removeProp(x, z);
    const cell = this.cells.get(k);
    for (const o of cell?.objects ?? []) o.visible = false;
    for (const e of cell?.insts ?? []) this.hideInst(e);
    this.addShaft(x, z);
    this.fogDirty = true;
    keepAwake(280);
  }

  /** Rules 27: render a scorched 3D blast crater (charred pit + jagged stone rim + ember glow). */
  addCrater(x, z) {
    const k = key(x, z);
    if (this.craterTiles.has(k)) return;
    this.craterTiles.add(k);
    const y = liftAt(x, z);
    const g = new THREE.Group();
    const pit = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 14),
      new THREE.MeshBasicMaterial({ color: 0x110c0a, transparent: true, opacity: 0.92, depthWrite: false }),
    );
    pit.rotation.x = -Math.PI / 2;
    pit.position.y = 0.015;
    g.add(pit);
    const ember = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.34, 14),
      new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.42, depthWrite: false }),
    );
    ember.rotation.x = -Math.PI / 2;
    ember.position.y = 0.017;
    g.add(ember);
    const rimMat = mat(0x463d36, { roughness: 1 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + ((x * 3 + z * 5) % 5) * 0.2;
      const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08 + (i % 2) * 0.025, 0), rimMat);
      chunk.position.set(Math.cos(a) * 0.38, 0.045, Math.sin(a) * 0.38);
      chunk.rotation.set(a, a * 1.7, 0);
      g.add(chunk);
    }
    g.position.set(x, y, z);
    this.group.add(g);
    this.addToCell(x, z, g);
    this.fogDirty = true;
    keepAwake(200);
  }

  /** Rules 28: metallic Spike Pressure Plate on floor (retracts when disarmed). */
  addSpikePlate(x, z) {
    const k = key(x, z);
    this.spikeMeshes ??= new Map();
    if (this.spikeMeshes.has(k)) return;
    const y = liftAt(x, z);
    const g = new THREE.Group();
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.03, 0.68),
      mat(0x3a3e48, { roughness: 0.45, metalness: 0.7 }),
    );
    plate.position.y = 0.018;
    g.add(plate);
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.31, 4),
      new THREE.MeshBasicMaterial({ color: 0xe89b3c, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    rim.rotation.x = -Math.PI / 2;
    rim.rotation.z = Math.PI / 4;
    rim.position.y = 0.035;
    g.add(rim);
    const spikes = new THREE.Group();
    const spikeMat = mat(0xd8dde8, { roughness: 0.25, metalness: 0.85 });
    for (const [sx, sz] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 5), spikeMat);
      cone.position.set(sx, 0.09, sz);
      spikes.add(cone);
    }
    g.add(spikes);
    g.position.set(x, y, z);
    this.group.add(g);
    this.addToCell(x, z, g);
    this.spikeMeshes.set(k, { group: g, spikes, rim });
    this.fogDirty = true;
  }

  disarmSpikePlate(x, z) {
    const entry = this.spikeMeshes?.get(key(x, z));
    if (!entry) return;
    entry.spikes.visible = false;
    entry.rim.material.color.setHex(0x555555);
    entry.rim.material.opacity = 0.25;
    keepAwake(180);
  }

  /** Rules 28: interactive golden-handled Dungeon Lever on floor plinth. */
  addDungeonLever(x, z) {
    const y = liftAt(x, z);
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.14, 0.28),
      mat(0x4b4640, { roughness: 0.85 }),
    );
    base.position.y = 0.07;
    g.add(base);
    const arm = new THREE.Group();
    arm.position.set(0, 0.12, 0);
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.032, 0.44, 6),
      mat(0x9ca3af, { roughness: 0.35, metalness: 0.8 }),
    );
    rod.position.y = 0.22;
    arm.add(rod);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8),
      mat(0xf0c95c, { roughness: 0.28, metalness: 0.75, emissive: 0x7c5310, emissiveIntensity: 0.45 }),
    );
    knob.position.y = 0.45;
    arm.add(knob);
    arm.rotation.z = 0.38;
    g.add(arm);
    g.position.set(x, y, z);
    this.group.add(g);
    this.addToCell(x, z, g);
    this.leverMesh = { group: g, arm, knob };
    this.fogDirty = true;
  }

  pullLeverVisual() {
    if (!this.leverMesh) return;
    this.leverMesh.arm.rotation.z = -0.46;
    this.leverMesh.knob.material.emissiveIntensity = 0.08;
    keepAwake(220);
  }

  /** Rules 28: shimmering golden cracks on a blastable Secret Vault Wall. */
  addSecretWall(x, z) {
    const y = liftAt(x, z);
    const g = new THREE.Group();
    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(1.03, 0.82, 1.03),
      new THREE.MeshBasicMaterial({ color: 0xf6d068, transparent: true, opacity: 0.22, wireframe: true }),
    );
    glow.position.y = 0.52;
    g.add(glow);
    g.position.set(x, y, z);
    this.group.add(g);
    this.addToCell(x, z, g);
    this.secretWallMesh = { group: g, glow };
    this.fogDirty = true;
  }

  breachSecretWallVisual() {
    if (!this.secretWallMesh) return;
    this.secretWallMesh.glow.material.color.setHex(0x4ade80);
    this.secretWallMesh.glow.material.opacity = 0.45;
    keepAwake(260);
  }

  /** Rules 16: highlight tiles that will chain-react from an elemental spell or brazier preview, with optional floating badge. */
  setChain(tiles, color = 0x38bdf8, badge = null) {
    this.chain.material.color.setHex(color);
    this.chain.set(tiles);
    if (this.chainBadge) {
      this.group.remove(this.chainBadge);
      this.chainBadge.material.map?.dispose();
      this.chainBadge.material.dispose();
      this.chainBadge = null;
    }
    if (!badge || !tiles?.length || typeof document === 'undefined') return;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    ctx.beginPath();
    ctx.arc(32, 32, 26, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(18, 14, 24, 0.88)';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = `#${color.toString(16).padStart(6, '0')}`;
    ctx.stroke();
    ctx.font = '28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, 32, 34);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    const cx = tiles.reduce((s, t) => s + t.x, 0) / tiles.length;
    const cz = tiles.reduce((s, t) => s + t.z, 0) / tiles.length;
    sp.position.set(cx, (this.liftAt?.(Math.round(cx), Math.round(cz)) ?? 0) + 1.05, cz);
    sp.scale.set(0.75, 0.75, 1);
    sp.renderOrder = 10;
    sp.raycast = () => {};
    this.group.add(sp);
    this.chainBadge = sp;
  }

  /** Spell ice (Ice Storm's) gets the striped sheet; it and a room's own black ice (`frozen`, act six) get frost. */
  setIce(keys, frozen = null) {
    if (frozen) this.frozen = new Set(frozen);
    this.ice.set([...keys].map((k) => {
      const [x, z] = k.split(',').map(Number);
      return { x, z };
    }));
    this.blackIce.set([...(this.frozen ?? [])].map((k) => {
      const [x, z] = k.split(',').map(Number);
      return { x, z };
    }));
    this.floors?.setFrost(new Set([...keys, ...(this.frozen ?? [])]));
  }

  // --- fog of war & wall fading ----------------------------------------------
  /** Registers objects standing on a tile, giving each mesh its own material. */
  /** A chasm's shaft at (x, z): rock faces toward solid ground, mist, and grit falling in. */
  addShaft(x, z) {
    this.holes ??= new Set();
    this.holes.add(key(x, z));
    const parts = [];
    for (const [dx, dz] of DIRS4) {
      const nk = key(x + dx, z + dz);
      if (this.grid.chasms.has(nk) || this.holes.has(nk)) continue;
      const face = new THREE.Mesh(SHAFT_GEO, shaftMaterial());
      face.position.set(x + dx * 0.5, -SHAFT_DEPTH / 2, z + dz * 0.5);
      face.rotation.y = Math.atan2(-dx, -dz); // facing into the hole
      face.receiveShadow = true;
      face.userData.noAO = true;
      parts.push(face, ...shaftRubble(x, z, dx, dz, SHAFT_DEPTH)); // stones lodged on the way down
    }
    const mist = new THREE.Mesh(WATER_GEO, this.chasmMistMat);
    mist.position.set(x, -0.78, z);
    mist.userData.noAO = true;
    const glow = new THREE.Mesh(WATER_GEO, this.chasmGlowMat);
    glow.position.set(x, -0.32, z);
    glow.userData.noAO = true;
    glow.userData.notFloor = true;
    glow.raycast = () => {};
    const bottom = new THREE.Mesh(WATER_GEO, CHASM_FLOOR);
    bottom.position.set(x, -SHAFT_DEPTH, z);
    bottom.userData.noAO = true;
    parts.push(mist, glow, bottom);
    this.group.add(...parts);
    const cell = this.addToCell(x, z, ...parts);
    this.motes.add(new THREE.Vector3(x, -0.02, z), () => cell.f, { embers: 0, dust: 3, spread: 0.4, fall: true }); // grit trickling down
    this.haze?.addMist(key(x, z), [-0.28, -0.6], 0.8); // a crack broken mid-fight (the room's chasms come with the haze)
  }

  /** Rules 6: the cracked floor at (x, z) gives way: its tile drops out, leaving a shaft. */
  breakCrack(x, z) {
    const k = key(x, z);
    if (!this.cracks.delete(k)) return;
    const cell = this.cells.get(k);
    for (const o of cell?.objects ?? []) o.visible = false;
    for (const e of cell?.insts ?? []) this.hideInst(e);
    this.addShaft(x, z);
    this.fogDirty = true;
  }

  /**
   * The baked shade on floor tile (x, z): a strip along each side that meets a wall (or a
   * ledge it stands below), starting at the wall's face (the kit's walls are half a tile thick).
   */
  addAO(x, z, immediate = false) {
    const g = this.grid;
    const k = key(x, z);
    if (g.isWall(x, z) || g.chasms.has(k) || g.links.has(k) || g.stairs.some((s) => s.x === x && s.z === z)) return;
    const high = ledgeAt(x, z);
    const entries = [];
    for (const [dx, dz] of DIRS4) {
      const nx = x + dx;
      const nz = z + dz;
      if (!g.inBounds(nx, nz)) continue;
      const wall = g.isWall(nx, nz) && !g.doors.has(key(nx, nz));
      const ledge = ledgeAt(nx, nz) > high;
      if (!wall && !ledge) continue;
      const face = wall && this.kit ? 0.75 : 0.5; // from this tile's centre
      const off = face - AO_DEPTH / 2;
      if (immediate) {
        const strip = new THREE.Mesh(AO_GEO, aoMaterial());
        strip.position.set(x + dx * off, high + 0.005, z + dz * off);
        strip.rotation.y = Math.atan2(-dx, -dz); // the dark edge (the plane's far side) toward the wall
        strip.renderOrder = -1;
        this.group.add(strip);
        this.addToCell(x, z, strip);
        entries.push({ type: 'obj', obj: strip });
      } else {
        _tmpPos.set(x + dx * off, high + 0.005, z + dz * off);
        _tmpQuat.setFromAxisAngle(_tmpScale.set(0, 1, 0), Math.atan2(-dx, -dz));
        _tmpScale.set(1, 1, 1);
        _tmpM4.compose(_tmpPos, _tmpQuat, _tmpScale);
        entries.push({ type: 'inst', record: this.queueInst('ao', x, z, AO_GEO, aoMaterial(), _tmpM4, { renderOrder: -1, noAO: true, noReflect: true }) });
      }
    }
    if (entries.length) this.ao.set(k, entries);
  }

  /** The shade on (x, z) drawn afresh (a wall beside it opened). */
  redoAO(x, z) {
    const k = key(x, z);
    const old = this.ao.get(k);
    if (old) {
      const cell = this.cells.get(k);
      for (const e of old) {
        if (e.type === 'inst') {
          this.hideInst(e.record.entry);
          if (cell) cell.insts = cell.insts.filter((p) => p !== e.record.entry);
        } else {
          disposeObj(e.obj);
          if (cell) cell.objects = cell.objects.filter((p) => p !== e.obj);
        }
      }
      this.ao.delete(k);
    }
    this.addAO(x, z, true);
  }

  /** This frame's bounce light (bounce.js): the floor lit by each torch and brazier, flickering
   * with it, and each pool, all as bright as their tile is seen. */
  tickBounce(t = 0, sway = 1) {
    beginBounce();
    for (const b of this.braziers.values()) if (b.lit) addBounce(b.g.position.x, 0.25, b.g.position.z, b.light.color, b.light.intensity * 0.07, 2.8);
    for (const t2 of this.torches) addBounce(t2.floor.x, liftAt(Math.round(t2.floor.x), Math.round(t2.floor.z)) + 0.2, t2.floor.z, t2.light.color, t2.light.intensity * 0.06, 2.6);
    for (const p of this.pools) {
      const f = this.cells.get(p.k)?.f ?? 0;
      addBounce(p.x, 0.3, p.z, POOL_BOUNCE, 0.22 * f, p.reach);
    }
    for (const c of this.candles) {
      const f = c.cell?.f ?? 0;
      if (f <= 0.01) continue;
      const flick = 1 + Math.sin(t * 11 + c.seed) * 0.14 * sway;
      addBounce(c.x + 0.1, 0.95, c.z + 0.08, 0xffb060, 0.28 * flick * f * this.torchDim, 2.4);
    }
    endBounce();
  }

  ensureCell(x, z) {
    const k = key(x, z);
    let cell = this.cells.get(k);
    if (!cell) {
      cell = { objects: [], mats: [], insts: [], f: 1, target: 1 };
      this.cells.set(k, cell);
    }
    return cell;
  }

  queueInst(batchKey, x, z, geo, material, matrix, opts = {}) {
    const cell = this.ensureCell(x, z);
    let batch = this._batches.get(batchKey);
    if (!batch) {
      batch = { geo, material, castShadow: !!opts.castShadow, receiveShadow: !!opts.receiveShadow, renderOrder: opts.renderOrder ?? 0, dither: !!opts.dither, pickable: !!opts.pickable, notFloor: !!opts.notFloor, noAO: !!opts.noAO, noReflect: !!opts.noReflect, items: [] };
      this._batches.set(batchKey, batch);
    }
    const rec = { cell, matrix: matrix.clone(), color: opts.color ?? null, tile: opts.tile ?? null, shorePhase: opts.shorePhase ?? null, wallRec: opts.wallRec ?? null, entry: null };
    batch.items.push(rec);
    return rec;
  }

  flushInstanced() {
    for (const b of this._batches.values()) {
      const n = b.items.length;
      if (!n) continue;
      const m = b.material.clone();
      delete m.userData.shared;
      if (m.userData.grain) stoneGrain(m, m.userData.grain, this.act);
      bounceLight(m);
      let geo = b.geo;
      let fadeAttr = null;
      if (b.dither) {
        ditherableInstanced(m);
        geo = b.geo.clone();
        delete geo.userData.shared;
        fadeAttr = new THREE.InstancedBufferAttribute(new Float32Array(n).fill(1), 1);
        geo.setAttribute('aFade', fadeAttr);
      }
      const mesh = new THREE.InstancedMesh(geo, m, n);
      mesh.castShadow = b.castShadow;
      mesh.receiveShadow = b.receiveShadow;
      mesh.renderOrder = b.renderOrder;
      mesh.frustumCulled = false;
      if (b.notFloor) mesh.userData.notFloor = true;
      if (b.noAO) mesh.userData.noAO = true;
      if (b.noReflect) mesh.userData.noReflect = true;
      if (b.pickable) {
        mesh.userData.tiles = b.items.map((it) => it.tile);
        this.raised.push(mesh);
      } else {
        mesh.raycast = () => {};
      }
      b.items.forEach((it, idx) => {
        mesh.setMatrixAt(idx, it.matrix);
        mesh.setColorAt(idx, it.color ? _tmpCol.copy(it.color) : _tmpCol.setScalar(1));
        const entry = { mesh, idx, color: it.color, m16: Array.from(it.matrix.elements), baseY: it.matrix.elements[13], visible: true, removed: false };
        it.entry = entry;
        it.cell.insts.push(entry);
        it.cell.applied = null;
        if (it.wallRec) it.wallRec.insts.push({ entry, mesh, idx, fadeAttr });
        if (it.shorePhase != null) this.instShores.push({ entry, mesh, idx, m16: entry.m16, phase: it.shorePhase });
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      this.group.add(mesh);
      this.instMeshes.push(mesh);
      this.fogDirty = true;
    }
    this._batches.clear();
  }

  hideInst(entry) {
    if (!entry || entry.removed) return;
    entry.removed = true;
    entry.visible = false;
    entry.mesh.instanceMatrix.array.set(ZERO_M16, entry.idx * 16);
    entry.mesh.instanceMatrix.needsUpdate = true;
  }

  addToCell(x, z, ...objects) {
    const cell = this.ensureCell(x, z);
    cell.applied = null; // the fog is applied to the new parts on the next tick
    this.fogDirty = true; // even when nothing else is easing (parts added after the first fog)
    for (const obj of objects) {
      cell.objects.push(obj);
      obj.traverse((o) => {
        if (!o.isMesh) return;
        o.material = o.material.clone();
        delete o.material.userData.shared;
        if (o.material.userData.grain) stoneGrain(o.material, o.material.userData.grain, this.act);
        if (o.material.userData.flame) flameShader(o.material);
        bounceLight(o.material); // the warm and cool light off torches' floors and pools (bounce.js)
        cell.mats.push({ m: o.material, base: o.material.color.clone() });
      });
    }
    return cell;
  }

  /**
   * What the heroes can see right now (a Set of tile keys). Tiles seen before stay
   * dimly drawn; tiles never seen stay black. `snap` skips the fade (new level).
   */
  setVision(visible, { snap = false, from = [] } = {}) {
    for (const k of visible) this.explored.add(k);
    const sweep = !snap && from.length && !calm();
    for (const [k, cell] of this.cells) {
      const target = visible.has(k) ? (this.dark?.has(k) ? DARK_SEEN : 1) : this.explored.has(k) ? REMEMBERED : 0;
      // What comes into sight fills in as a wave out from the eyes that saw it.
      if (sweep && target > cell.target) {
        const [x, z] = k.split(',').map(Number);
        const d = Math.min(...from.map((e) => Math.hypot(e.x - x, e.z - z)));
        cell.delay = Math.min(1, Math.max(0, d - 1) * 0.08);
        if (cell.f < 0.08) cell.flash = 1; // warm lantern-spill bloom on newly discovered tiles
      } else if (target <= cell.target) cell.delay = 0;
      cell.target = target;
      if (snap) cell.f = cell.target;
    }
    this.fogDirty = true;
    this.wisps.dirty = true;
    if (snap) this.tickFog(0);
  }

  /** The room's dark tiles (rules 6), drawn dimmer when in sight; set before the first setVision. */
  setDark(keys) {
    this.dark = new Set(keys);
  }

  isExplored(x, z) {
    return this.explored.has(key(x, z));
  }

  /**
   * A room on two floors: while a figure takes the stairs, the floor it leaves (`which`, 'upper'
   * or 'lower') fades to a cold ghost of itself; null brings it back. Drawn only.
   */
  focusFloor(which) {
    if (!this.grid.lower?.size) return;
    if (!this.lowerCells) {
      // The lower hall's tiles and the walls round them.
      this.lowerCells = new Set(this.grid.lower);
      for (const k of this.grid.lower) {
        const [x, z] = k.split(',').map(Number);
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          if (this.grid.isWall(x + dx, z + dz)) this.lowerCells.add(key(x + dx, z + dz));
        }
      }
    }
    if (which) this.ghost.which = which;
    this.ghost.target = which ? 1 : 0;
    this.fogDirty = true;
  }

  tickFog(dt) {
    let moving = false;
    const k = Math.min(1, dt * 5);
    const g = this.ghost;
    let ghostly = false;
    if (g.k !== g.target) {
      g.k += Math.sign(g.target - g.k) * Math.min(Math.abs(g.target - g.k), dt * 3);
      moving = true;
      ghostly = true; // every cell on that floor is coloured afresh
    }
    const dirtyColors = new Set();
    const dirtyMats = new Set();
    for (const [ck, cell] of this.cells) {
      if (ghostly) cell.applied = null;
      if (cell.delay > 0) { // waiting for the wave to reach it (setVision)
        cell.delay -= dt;
        moving = true;
        continue;
      }
      if (cell.f !== cell.target) {
        cell.f += (cell.target - cell.f) * k;
        if (Math.abs(cell.target - cell.f) < 0.01) cell.f = cell.target;
        else moving = true;
      } else if (!(cell.flash > 0) && cell.applied === cell.f) continue;
      const fl = cell.flash > 0 ? cell.flash : 0;
      if (fl > 0) {
        cell.flash = Math.max(0, fl - dt * 2.8);
        if (cell.flash > 0) moving = true;
      }
      cell.applied = cell.f;
      const ghost = g.k > 0 && (this.lowerCells.has(ck) === (g.which === 'lower'));
      if (ghost) GHOST_TINT.setRGB(1, 1, 1).lerp(GHOST, g.k);
      const wr = 1 + 0.24 * fl, wg = 1 + 0.14 * fl, wb = 1 + 0.02 * fl;
      for (const { m, base } of cell.mats) {
        m.color.setRGB(base.r * cell.f * wr, base.g * cell.f * wg, base.b * cell.f * wb);
        if (ghost) m.color.multiply(GHOST_TINT);
      }
      const vis = cell.f > 0.005;
      for (const o of cell.objects) o.visible = vis;
      if (cell.insts.length) {
        _tmpCol.setRGB(cell.f * wr, cell.f * wg, cell.f * wb);
        if (ghost) _tmpCol.multiply(GHOST_TINT);
        const yOff = rising.get(ck) ?? 0;
        for (const inst of cell.insts) {
          if (inst.removed) continue;
          inst.mesh.setColorAt(inst.idx, inst.color ? _tmpInstCol.copy(inst.color).multiply(_tmpCol) : _tmpCol);
          dirtyColors.add(inst.mesh);
          if (vis !== inst.visible || (vis && yOff)) {
            inst.visible = vis;
            if (vis) {
              inst.mesh.instanceMatrix.array.set(inst.m16, inst.idx * 16);
              if (yOff) inst.mesh.instanceMatrix.array[inst.idx * 16 + 13] = inst.baseY + yOff;
            } else {
              inst.mesh.instanceMatrix.array.set(ZERO_M16, inst.idx * 16);
            }
            dirtyMats.add(inst.mesh);
          }
        }
      }
    }
    for (const m of dirtyColors) m.instanceColor.needsUpdate = true;
    for (const m of dirtyMats) m.instanceMatrix.needsUpdate = true;
    this.fogDirty = moving;
  }

  /**
   * Walls between the camera and a figure fade out of the way: a wall is "in front" when it is
   * a little nearer the camera along the view and lines up with the figure on screen (`inFront`,
   * from whichever side the view is turned to).
   */
  tickFade(dt) {
    const who = this.fadeSources();
    const view = this.stage?.view?.() ?? { x: 1, z: 1 };
    const k = Math.min(1, dt * 8);
    this.fading = false;
    for (const w of this.walls) {
      let target = 1;
      for (const p of who) {
        if (inFront(w, p, view)) {
          target = FADED;
          break;
        }
      }
      if (Math.abs(w.opacity - target) < 0.005) continue;
      w.opacity += (target - w.opacity) * k;
      if (Math.abs(w.opacity - target) < 0.01) w.opacity = target;
      else this.fading = true;
      const see = w.opacity < 0.999;
      for (const m of [...w.meshes, ...(this.wallDecor?.get(key(w.x, w.z)) ?? [])]) {
        m.traverse((o) => {
          if (!o.isMesh || Array.isArray(o.material)) return;
          ditherable(o.material).value = w.opacity; // a screen door, not glass (dither.js)
          o.castShadow = !see;
        });
      }
      for (const inst of w.insts ?? []) {
        if (inst.entry.removed) continue;
        inst.fadeAttr.setX(inst.idx, w.opacity);
        inst.fadeAttr.needsUpdate = true;
      }
    }
  }

  // --- props ----------------------------------------------------------------------
  /**
   * Barrels and crates (low, half cover) and columns (full height, fade like walls). A few
   * crates carry a lit candle. Plain boxes stand in when the kit didn't load.
   */
  addProp({ x, z, kind }) {
    const parts = [];
    const turn = hash(x, z, 5) * Math.PI * 2;
    const kitPiece = (name, scale, dx = 0, dz = 0, y = 0) => {
      const p = this.kit ? piece(name) : null;
      if (!p) return null;
      p.scale.setScalar(scale);
      p.position.set(x + dx, y, z + dz);
      p.rotation.y = turn + dx * 3;
      parts.push(p);
      return p;
    };
    const box = (w, h, color) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat(color));
      m.position.set(x, h / 2, z);
      m.castShadow = m.receiveShadow = true;
      parts.push(m);
    };
    if (kind === 'brazier') return this.addBrazier(x, z);
    if (kind === 'lever') return this.addLever(x, z);
    if (kind === 'gong') return this.addGong(x, z);
    if (kind === 'captive') return this.addCaptive(x, z);
    if (kind === 'floodgate' || kind === 'obelisk' || kind === 'shrine' || kind === 'phylactery') {
      const col = kind === 'floodgate' ? 0x38bdf8 : kind === 'obelisk' ? 0xa855f7 : kind === 'phylactery' ? 0x10b981 : 0xdc2626;
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.34, 0.22, 8),
        new THREE.MeshStandardMaterial({ color: 0x302b36, roughness: 0.75 }),
      );
      plinth.position.set(x, 0.11, z);
      const spire = new THREE.Mesh(
        kind === 'obelisk'
          ? new THREE.ConeGeometry(0.18, 0.95, 4)
          : kind === 'shrine' || kind === 'phylactery'
            ? new THREE.OctahedronGeometry(kind === 'phylactery' ? 0.26 : 0.22, 0)
            : new THREE.TorusGeometry(0.2, 0.055, 8, 16),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: kind === 'phylactery' ? 1.0 : 0.75, metalness: 0.35, roughness: 0.3 }),
      );
      spire.position.set(x, kind === 'obelisk' ? 0.68 : kind === 'phylactery' ? 0.62 : 0.48, z);
      const runeGeo = new THREE.RingGeometry(0.36, 0.45, 24);
      runeGeo.rotateX(-Math.PI / 2);
      const rune = new THREE.Mesh(
        runeGeo,
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      rune.position.set(x, 0.04, z);
      const pillarGeo = new THREE.CylinderGeometry(0.14, 0.34, 1.85, 12, 1, true);
      const pillar = new THREE.Mesh(
        pillarGeo,
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      pillar.position.set(x, 0.96, z);
      parts.push(plinth, spire, rune, pillar);
    } else if (kind === 'barrel' || kind === 'keg') {
      if (!kitPiece('barrel_small', 0.5, -0.12, -0.1)) box(0.5, 0.5, kind === 'keg' ? 0x8a2420 : 0x6b4a2c);
      else if (kind === 'barrel' && hash(x, z, 6) > 0.4) kitPiece('barrel_small', 0.36, 0.24, 0.2);
      if (kind === 'keg') {
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14),
          new THREE.MeshStandardMaterial({ color: 0xc92a2a, emissive: 0x5c0f0f, emissiveIntensity: 0.5, roughness: 0.45 }),
        );
        band.position.set(x - 0.12, 0.26, z - 0.1);
        band.raycast = () => {};
        parts.push(band);
      }
    } else if (kind === 'crate') {
      if (!kitPiece('box_small', 0.55)) box(0.55, 0.55, 0x7a5a34);
      else if (hash(x, z, 7) > 0.55) kitPiece('box_small', 0.32, 0.04, -0.02, 0.55);
      else if (hash(x, z, 7) > 0.3 && this.candles.length < 6) {
        kitPiece('candle_lit', 0.3, 0.1, 0.08, 0.55);
        this.candles.push({ seed: hash(x, z, 8) * 10, cell: null, x, z });
      }
    } else {
      if (!kitPiece('column', 0)) box(0.5, KIT_WALL * 1.5, 0x6f6862);
      else parts[0].scale.set(0.6, 1.1, 0.6); // 1.4 tall in the kit: about one and a half walls
    }
    const sh = contactShadow(kind === 'column' ? 0.92 : 0.78, 0.45);
    sh.position.set(x, 0.013, z);
    parts.push(sh);
    this.group.add(...parts);
    const cell = this.addToCell(x, z, ...parts);
    for (const c of this.candles) c.cell ??= cell;
    if (kind === 'barrel' || kind === 'crate' || kind === 'keg') (this.propParts ??= new Map()).set(key(x, z), parts);
    if (kind === 'barrel' || kind === 'crate' || kind === 'keg') (this.propKinds ??= new Map()).set(key(x, z), kind);
    if (kind === 'column') {
      const meshes = [];
      for (const p of parts) p.traverse((o) => {
        if (o.isMesh && !Array.isArray(o.material)) {
          ditherable(o.material);
          meshes.push(o);
        }
      });
      this.walls.push({ x, z, meshes, insts: [], opacity: 1 });
    }
  }

  /** Rules 9: an alarm gong, a bronze disc hung in a dark wooden frame. */
  addGong(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.PI / 4; // its face toward the camera
    const wood = mat(0x3a2618);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.95, 0.07), wood);
      post.position.set(s * 0.36, 0.475, 0);
      g.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 0.09), wood);
    beam.position.y = 0.95;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.035, 28), mat(0xb8892e, { metalness: 0.85, roughness: 0.35, emissive: 0x2a1a04 }));
    disc.rotation.x = Math.PI / 2;
    disc.position.y = 0.55;
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), mat(0xd8a848, { metalness: 0.9, roughness: 0.3 }));
    boss.scale.z = 0.4;
    boss.position.set(0, 0.55, 0.02);
    g.add(beam, disc, boss);
    g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    this.group.add(g);
    this.addToCell(x, z, g);
    this.gongDisc = disc;
  }

  /** Rules 9: the gong is struck: it shivers for a moment. */
  async strikeGong() {
    const d = this.gongDisc;
    if (!d) return;
    await tween(900, (t) => { d.rotation.z = Math.sin(t * Math.PI * 9) * 0.12 * (1 - t); });
    d.rotation.z = 0;
  }

  /** Rules 9: a prisoner in rags, chained to a post. Freed or dragged off, `removeProp` takes them away. */
  addCaptive(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.PI / 4; // facing the camera, the post behind
    g.scale.setScalar(1.7); // a figure's height
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 8), mat(0x4a3424));
    post.position.set(0, 0.45, -0.16);
    const rags = mat(0x8a7a5c);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.36, 10), rags);
    body.position.set(0, 0.2, 0);
    body.rotation.x = 0.15;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), mat(0xc49a7c));
    head.position.set(0, 0.47, 0.03);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x3a2a1e));
    hair.position.copy(head.position);
    const iron = mat(0x3b3b40, { metalness: 0.7, roughness: 0.45 });
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.015, 6, 18), iron);
    chain.rotation.x = Math.PI / 2;
    chain.position.set(0, 0.3, -0.05);
    g.add(post, body, head, hair, chain);
    g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    this.group.add(g);
    this.addToCell(x, z, g);
    (this.propParts ??= new Map()).set(key(x, z), [g]);
  }

  /**
   * Rules 9: a secret door is found: its wall goes, the walls around it are drawn again to frame
   * a doorway, and a closed door stands there (the grid already has it).
   */
  revealSecret(x, z) {
    const k = key(x, z);
    if (this.doors.has(k)) return;
    this.scars.clear(x, z);
    this.arrows.clear(x, z);
    const cell = this.cells.get(k);
    if (cell) {
      for (const o of cell.objects) disposeObj(o);
      for (const e of cell.insts) this.hideInst(e);
      cell.objects = [];
      cell.mats = [];
      cell.insts = [];
    }
    this.walls = this.walls.filter((w) => w.x !== x || w.z !== z);
    if (this.kit) {
      this.addKitFloor(x, z, true);
      for (const [dx, dz] of DIRS4) this.redrawKitWall(x + dx, z + dz);
    } else {
      const tile = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 1), mat(0x4a4540));
      tile.position.set(x, -0.1, z);
      tile.receiveShadow = true;
      this.group.add(tile);
      this.addToCell(x, z, tile);
    }
    const d = this.grid.doors.get(k) ?? { x, z, open: false };
    this.doors.set(k, { ...this.addDoor(d), opened: d.open });
    for (const [dx, dz] of DIRS4) this.redoAO(x + dx, z + dz);
    this.fogDirty = true;
  }

  /** A kit wall tile drawn again (its neighbours changed), keeping whatever else stands in its cell. */
  redrawKitWall(x, z) {
    const k = key(x, z);
    const old = this.kitWalls?.get(k);
    if (!old || !this.grid.isWall(x, z)) return;
    const cell = this.cells.get(k);
    for (const item of old) {
      if (item.type === 'inst') {
        this.hideInst(item.record.entry);
        if (cell) cell.insts = cell.insts.filter((p) => p !== item.record.entry);
      } else {
        disposeObj(item.obj);
        if (cell) cell.objects = cell.objects.filter((o) => o !== item.obj);
      }
    }
    this.walls = this.walls.filter((w) => w.x !== x || w.z !== z);
    this.addKitWall(x, z, true);
  }

  /**
   * Rules 7: a barrel or crate smashed: it goes (removeProp) and leaves broken staves and boards
   * lying round its tile for the rest of the fight (drawn only).
   */
  smashProp(x, z) {
    const kind = this.propKinds?.get(key(x, z));
    this.removeProp(x, z);
    if (!this.canDebris(x, z)) return;
    const wood = kind === 'barrel' ? [0x7a5634, 0x5e4026, 0x8a6a44] : [0x8a6a44, 0x6e5232, 0x9a7a50];
    const y0 = liftAt(x, z);
    const pieces = [];
    const n = 6 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const long = Math.random() < 0.6;
      const m = new THREE.Mesh(DEBRIS_GEO, mat(wood[i % wood.length], { roughness: 0.9 }));
      m.scale.set(long ? 0.05 : 0.09, 0.025, long ? 0.2 + Math.random() * 0.12 : 0.09);
      const a = Math.random() * Math.PI * 2;
      const d = 0.1 + Math.random() * 0.32;
      m.position.set(x + Math.cos(a) * d, y0 + 0.015 + Math.random() * 0.012, z + Math.sin(a) * d);
      m.rotation.set((Math.random() - 0.5) * 0.25, Math.random() * Math.PI, (Math.random() - 0.5) * 0.25);
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
      pieces.push(m);
    }
    if (kind === 'barrel') {
      // A hoop off the barrel.
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 4, 18).rotateX(Math.PI / 2), mat(0x3a3634, { roughness: 0.5, metalness: 0.6 }));
      hoop.position.set(x + 0.12, y0 + 0.014, z - 0.08);
      hoop.rotation.z = 0.08;
      this.group.add(hoop);
      pieces.push(hoop);
    }
    this.addToCell(x, z, ...pieces);
    this.fogDirty = true;
  }

  /** Whether broken pieces can lie on (x, z): not over water, a chasm or a pit. */
  canDebris(x, z) {
    const k = key(x, z);
    return !this.grid.water?.has(k) && !this.grid.chasms?.has(k);
  }

  /** Rules 7: a barrel or crate smashed to pieces: it's gone, and so is a candle on it. */
  removeProp(x, z) {
    const k = key(x, z);
    const parts = this.propParts?.get(k);
    if (!parts) return;
    this.arrows?.clear(x, z);
    this.propParts.delete(k);
    const cell = this.cells.get(k);
    for (const p of parts) {
      disposeObj(p);
      if (cell) cell.objects = cell.objects.filter((o) => o !== p);
    }
    this.candles = this.candles.filter((c) => c.x !== x || c.z !== z);
    this.fogDirty = true;
  }

  /**
   * Rules 7: a thrown torch (a stick with a flame) or the Light cantrip (a glowing mote) on a
   * tile, borrowing a kept point light so the scene's light count never changes.
   */
  addLamp(x, z, radius, spell = false) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    if (spell) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff4c8 }));
      orb.position.y = 0.7;
      g.add(orb);
    } else {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.42, 6), mat(0x5a3a20));
      stick.position.set(0, 0.05, 0);
      stick.rotation.z = Math.PI / 2.3;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 8), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
      flame.position.set(0.2, 0.16, 0);
      g.add(stick, flame);
    }
    const light = new SpellLight(spell ? 0xfff0d0 : 0xffa050, spell ? 2.2 : 1.6, radius + 1.5, 2);
    light.position.set(x, spell ? 0.8 : 0.45, z);
    this.group.add(g, light);
    const cell = this.addToCell(x, z, g);
    (this.lamps ??= []).push({ g, light });
    if (!spell) this.motes.add(new THREE.Vector3(x + 0.2, 0.24, z), () => cell.f, { embers: 3, dust: 3, spread: 0.7 }); // a thrown torch
  }

  /** A brazier: an iron bowl of coals on a stem, lit, that a hero can tip over (tipBrazier). */
  addBrazier(x, z) {
    const iron = mat(0x2e2a28, { roughness: 0.55, metalness: 0.6 });
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const part = (geo, m, y) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.y = y;
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    };
    part(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 14), iron, 0.03);
    part(new THREE.CylinderGeometry(0.035, 0.05, 0.5, 8), iron, 0.3);
    part(new THREE.CylinderGeometry(0.27, 0.13, 0.2, 14), iron, 0.62);
    const coals = part(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 14),
      new THREE.MeshStandardMaterial({ color: 0x5a1a08, emissive: 0xff5a14, emissiveIntensity: 1.6, roughness: 0.9 }), 0.71);
    coals.castShadow = false;
    const light = new THREE.PointLight(0xff7a2a, 3, 3.6, 2);
    light.position.set(0, 1.0, 0);
    g.add(light, contactShadow(0.75, 0.48));
    g.userData.tile = { x, z };
    this.group.add(g);
    this.pickables.push(g);
    const cell = this.addToCell(x, z, g);
    const b = { g, light, coals, cell, lit: true, seed: hash(x, z, 9) * 10 };
    this.braziers.set(key(x, z), b);
    this.motes.add(new THREE.Vector3(x, 0.78, z), () => (b.lit ? cell.f : 0), { embers: 8, dust: 6, spread: 0.9 });
  }

  /**
   * The brazier at (x, z) goes over, away from (fromX, fromZ), and its fire goes out (the coals
   * on the floor are the fire layer). `instant` for a restored fight.
   */
  async tipBrazier(x, z, fromX, fromZ, instant = false) {
    const b = this.braziers.get(key(x, z));
    if (!b || !b.lit) return;
    b.lit = false;
    const dx = Math.sign(x - fromX);
    const dz = Math.sign(z - fromZ);
    const norm = Math.hypot(dx, dz) || 1;
    const fall = (t) => {
      b.g.rotation.z = -(dx / norm) * (Math.PI / 2) * t;
      b.g.rotation.x = (dz / norm) * (Math.PI / 2) * t;
      b.g.position.y = 0.2 * t; // the bowl's rim rests on the floor
      b.light.intensity = 3 * (1 - t);
      b.coals.material.emissiveIntensity = 1.6 * (1 - t);
    };
    if (instant) return fall(1);
    await tween(380, (t) => fall(t), (t) => t * t);
  }

  /** A lever on an iron post: thrown back when pulled (setGates). */
  addLever(x, z) {
    const iron = mat(0x2e2a28, { roughness: 0.55, metalness: 0.6 });
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.26), mat(0x7d766f));
    base.position.y = 0.15;
    base.castShadow = base.receiveShadow = true;
    g.add(base);
    const pivot = new THREE.Group();
    pivot.position.y = 0.3;
    pivot.rotation.x = -0.6;
    g.add(pivot);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8), iron);
    arm.position.y = 0.25;
    arm.castShadow = true;
    pivot.add(arm);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mat(0x8a2a1a, { roughness: 0.5 }));
    knob.position.y = 0.5;
    pivot.add(knob);
    g.userData.tile = { x, z };
    this.group.add(g);
    this.pickables.push(g);
    this.addToCell(x, z, g);
    this.levers.set(key(x, z), pivot);
  }

  /** Iron bars in a stone frame, spanning the tile like a door; raised, they hang overhead. */
  addGate({ x, z, down }) {
    const across = (dx, dz) => this.grid.isWall(x + dx, z + dz) || this.grid.gates.has(key(x + dx, z + dz));
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    if (!(across(-1, 0) || across(1, 0))) g.rotation.y = Math.PI / 2;
    if (this.kit) g.scale.y = KIT_WALL / 0.78;
    const iron = mat(0x34302d, { roughness: 0.5, metalness: 0.7 });
    const bars = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6), iron);
      bar.position.set(-0.42 + i * 0.168, 0.36, 0);
      bar.castShadow = true;
      bars.add(bar);
    }
    for (const y of [0.12, 0.62]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1, 0.04, 0.05), iron);
      rail.position.y = y;
      bars.add(rail);
    }
    g.add(bars);
    this.group.add(g);
    this.addToCell(x, z, g);
    const gate = { bars, x, z };
    this.placeGate(gate, down ? 1 : 0);
    return gate;
  }

  /** `t` 1: down on the floor; 0: raised overhead, the tips of the bars just showing. */
  placeGate(gate, t) {
    gate.t = t;
    gate.bars.position.y = (1 - t) * 0.66;
  }

  /** Every portcullis drops (`down`) or rises, and the levers are thrown. `instant` for a restored fight. */
  async setGates(down, instant = false) {
    for (const pivot of this.levers.values()) pivot.rotation.x = down ? 0.6 : -0.6;
    const to = down ? 1 : 0;
    if (instant) return this.gates.forEach((g) => this.placeGate(g, to));
    const from = this.gates.map((g) => g.t);
    const move = (k) => this.gates.forEach((g, i) => this.placeGate(g, from[i] + (to - from[i]) * k));
    const rattle = (a) => this.gates.forEach((g) => { g.bars.position.x = a * (Math.random() - 0.5); });
    if (calm()) {
      keepAwake(800);
      await tween(down ? 260 : 700, move, down ? (t) => t * t : easeOut);
      return;
    }
    keepAwake(1500);
    if (down) {
      // It drops, slams into the floor, bounces once and settles in a cloud of dust.
      await tween(240, (t) => move(t * t), linear);
      for (const g of this.gates) {
        dustFx(this.stage.scene, g, { count: 10, size: 0.45, y: liftAt(g.x, g.z) });
        this.sift(g.x, g.z, 0.95);
      }
      await tween(260, (t) => {
        move(1 - 0.09 * Math.sin(t * Math.PI) * (1 - t));
        rattle(0.03 * (1 - t));
      }, linear);
      rattle(0);
      return;
    }
    // Wound up by its chain: in jerks, shivering at each, grit falling from the slot above.
    for (const g of this.gates) this.sift(g.x, g.z, 0.95);
    const pulls = 4;
    for (let p = 0; p < pulls; p++) {
      await tween(150, (t) => {
        move((p + easeOut(t)) / pulls);
        rattle(0.025 * Math.sin(t * Math.PI));
      }, linear);
      await wait(70);
    }
    rattle(0);
  }

  // --- tile kit ------------------------------------------------------------------
  kitFloorSpec(x, z) {
    const r = hash(x, z);
    const name = r < 0.07 ? 'floor_tile_small_broken_A' : r < 0.13 ? 'floor_tile_small_broken_B'
      : r < 0.18 ? 'floor_tile_small_weeds_A' : 'floor_tile_small';
    const yaw = Math.floor(hash(x, z, 1) * 4) * (Math.PI / 2);
    return { name, yaw };
  }

  /** A floor tile: mostly plain, some cracked or overgrown, turned at random. */
  kitFloorPiece(x, z) {
    const { name, yaw } = this.kitFloorSpec(x, z);
    const p = piece(name) ?? piece('floor_tile_small');
    p.scale.setScalar(0.5);
    p.position.set(x, -0.025, z);
    p.rotation.y = yaw;
    return p;
  }

  addKitFloor(x, z, immediate = false) {
    const { name, yaw } = this.kitFloorSpec(x, z);
    const spec = !immediate ? (pieceSpec(name) ?? pieceSpec('floor_tile_small')) : null;
    if (!spec) {
      const p = this.kitFloorPiece(x, z);
      this.group.add(p);
      this.addToCell(x, z, p);
      return { type: 'obj', obj: p };
    }
    _tmpPos.set(x, -0.025, z);
    _tmpQuat.setFromAxisAngle(_tmpScale.set(0, 1, 0), yaw);
    _tmpScale.setScalar(0.5);
    _tmpM4.compose(_tmpPos, _tmpQuat, _tmpScale).multiply(spec.localMatrix);
    return { type: 'inst', record: this.queueInst(`floor:${name}`, x, z, spec.geometry, spec.material, _tmpM4, { receiveShadow: true }) };
  }

  /**
   * A wall tile becomes wall segments from its centre to each neighbouring wall (east and
   * south; the others reach in from their side), short stubs framing doors, and a pillar
   * at corners, junctions and lone wall tiles.
   */
  addKitWall(x, z, immediate = false) {
    const g = this.grid;
    const wallAt = (a, b) => g.inBounds(a, b) && g.isWall(a, b);
    const doorAt = (a, b) => g.doors.has(key(a, b));
    const sy = KIT_WALL / 4;
    const wallSpec = !immediate ? pieceSpec('wall_half') : null;
    const pillarSpec = !immediate ? pieceSpec('pillar') : null;
    if (!wallSpec || !pillarSpec) {
      const parts = [];
      const arm = (dx, dz, len = 1) => {
        const p = piece('wall_half');
        p.scale.set(0.5 * len, sy, 0.5);
        p.position.set(x, 0, z);
        p.rotation.y = dx > 0 ? 0 : dx < 0 ? Math.PI : dz > 0 ? -Math.PI / 2 : Math.PI / 2;
        parts.push(p);
      };
      if (wallAt(x + 1, z)) arm(1, 0);
      if (wallAt(x, z + 1)) arm(0, 1);
      const links = DIRS4.filter(([dx, dz]) => wallAt(x + dx, z + dz) || doorAt(x + dx, z + dz));
      for (const [dx, dz] of links) if (doorAt(x + dx, z + dz)) arm(dx, dz, 0.5);
      const straight = links.length === 2 && links[0][0] === -links[1][0] && links[0][1] === -links[1][1];
      if (!straight) {
        const pillar = piece('pillar');
        pillar.scale.set(0.34, sy * 1.04, 0.34);
        pillar.position.set(x, 0, z);
        parts.push(pillar);
      }
      // Floor shows around the wall's foot next to rooms.
      let open = false;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (g.inBounds(x + dx, z + dz) && !g.isWall(x + dx, z + dz)) open = true;
      const floor = open ? this.kitFloorPiece(x, z) : null;
      const all = floor ? [...parts, floor] : parts;
      this.group.add(...all);
      this.addToCell(x, z, ...all);
      (this.kitWalls ??= new Map()).set(key(x, z), all.map((obj) => ({ type: 'obj', obj })));
      const meshes = [];
      for (const p of parts) p.traverse((o) => { if (o.isMesh && !Array.isArray(o.material)) { ditherable(o.material); meshes.push(o); } });
      this.walls.push({ x, z, meshes, insts: [], opacity: 1 });
      return;
    }
    const wallRec = { x, z, meshes: [], insts: [], opacity: 1 };
    const entries = [];
    const arm = (dx, dz, len = 1) => {
      const yaw = dx > 0 ? 0 : dx < 0 ? Math.PI : dz > 0 ? -Math.PI / 2 : Math.PI / 2;
      _tmpPos.set(x, 0, z);
      _tmpQuat.setFromAxisAngle(_tmpScale.set(0, 1, 0), yaw);
      _tmpScale.set(0.5 * len, sy, 0.5);
      _tmpM4.compose(_tmpPos, _tmpQuat, _tmpScale).multiply(wallSpec.localMatrix);
      entries.push({ type: 'inst', record: this.queueInst('wall_half', x, z, wallSpec.geometry, wallSpec.material, _tmpM4, { castShadow: true, receiveShadow: true, dither: true, notFloor: true, wallRec }) });
    };
    if (wallAt(x + 1, z)) arm(1, 0);
    if (wallAt(x, z + 1)) arm(0, 1);
    const links = DIRS4.filter(([dx, dz]) => wallAt(x + dx, z + dz) || doorAt(x + dx, z + dz));
    for (const [dx, dz] of links) if (doorAt(x + dx, z + dz)) arm(dx, dz, 0.5);
    const straight = links.length === 2 && links[0][0] === -links[1][0] && links[0][1] === -links[1][1];
    if (!straight) {
      _tmpPos.set(x, 0, z);
      _tmpQuat.identity();
      _tmpScale.set(0.34, sy * 1.04, 0.34);
      _tmpM4.compose(_tmpPos, _tmpQuat, _tmpScale).multiply(pillarSpec.localMatrix);
      entries.push({ type: 'inst', record: this.queueInst('pillar', x, z, pillarSpec.geometry, pillarSpec.material, _tmpM4, { castShadow: true, receiveShadow: true, dither: true, notFloor: true, wallRec }) });
    }
    let open = false;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (g.inBounds(x + dx, z + dz) && !g.isWall(x + dx, z + dz)) open = true;
    if (open) entries.push(this.addKitFloor(x, z));
    (this.kitWalls ??= new Map()).set(key(x, z), entries);
    this.walls.push(wallRec);
  }

  /**
   * Cracks, fallen bricks, alcoves, moss and chains on the kit walls (wallDecor.js), never on
   * the tiles in `skip` (secret doors). Called once a fight, after the board is made.
   */
  dressWalls(skip = []) {
    if (!this.kit || this.wallDecor) return;
    this.wallDecor = dressWalls(this, { skip: new Set(skip), avoid: this.decorAvoid ?? [], candle: piece('candle_lit') });
    this.fogDirty = true;
  }

  /** A hanging banner on a wall facing the camera. */
  addBanner({ x, z, dx, dz }) {
    const b = piece('banner_red');
    if (!b) return;
    b.scale.set(0.42, KIT_WALL / 4, 0.5);
    // Hung from a pivot at its top edge, so it can swing out from the wall (render/life.js).
    const top = new THREE.Box3().setFromObject(b).max.y;
    b.position.set(0, -top, 0);
    const pivot = new THREE.Group();
    pivot.rotation.order = 'YXZ'; // the swing turns about the wall's own horizontal
    pivot.position.set(x, top, z);
    pivot.rotation.y = Math.atan2(dx, dz);
    pivot.add(b);
    this.group.add(pivot);
    this.addToCell(x, z, pivot);
    this.banners.push({ pivot, x: x + dx * 0.5, z: z + dz * 0.5, kick: 0, ph: Math.random() * 6.3 });
  }

  // --- props ------------------------------------------------------------------
  /**
   * Grave mode: a short candle left burning beside a hero who died for good (no light of its
   * own: the scene's light count stays fixed). `side` picks the corner, away from the body.
   */
  graveCandle(x, z, side = 1) {
    if (this.graves.some((g) => g.x === x && g.z === z)) return;
    const y = ledgeAt(x, z);
    const at = { x: x + 0.3 * side, z: z + 0.3 };
    const wax = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.7, emissive: 0x4a3418, emissiveIntensity: 0.5 });
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.18, 10), wax);
    candle.position.set(at.x, y + 0.09, at.z);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.014, 14), wax);
    pool.position.set(at.x, y + 0.006, at.z);
    const flame = new THREE.Mesh(FLAME_GEO, flameMaterial(0xffc27a));
    flame.position.set(at.x, y + 0.18, at.z);
    flame.scale.set(0.55, 0.8, 0.55);
    for (const m of [candle, pool, flame]) {
      m.raycast = () => {};
      this.group.add(m);
    }
    candle.castShadow = true;
    this.addToCell(x, z, candle, pool, flame);
    this.graves.push({ x, z, flame, seed: Math.random() * 6.3 });
    keepAwake(300);
  }

  addTorch({ x, z, dx, dz }) {
    let holder;
    let pos;
    const flame = new THREE.Mesh(FLAME_GEO, flameMaterial(0xffb066)); // a shader flame on a card facing the camera (flame.js)
    flame.raycast = () => {};
    const lamp = this.kit ? sconce(this.act) : null;
    let colors = { flame: 0xffb066, light: 0xff8a3d };
    if (lamp) {
      // The act's own wall light (sconces.js), on the wall's face.
      holder = lamp.holder;
      holder.position.set(x + dx * 0.25, 0, z + dz * 0.25);
      holder.rotation.y = Math.atan2(dx, dz);
      flame.position.copy(lamp.at).applyAxisAngle(new THREE.Vector3(0, 1, 0), holder.rotation.y).add(holder.position);
      flame.scale.setScalar(lamp.scale);
      colors = lamp;
      flame.material.color.set(lamp.flame);
    } else if (this.kit && (holder = piece('torch_mounted'))) {
      // Mounted on the wall face (the kit's walls are half a tile thick).
      pos = new THREE.Vector3(x + dx * 0.25, 0.55, z + dz * 0.25);
      holder.scale.setScalar(0.5);
      holder.position.copy(pos);
      holder.rotation.y = Math.atan2(dx, dz);
      flame.position.copy(pos).add(new THREE.Vector3(dx * 0.26, 0.38, dz * 0.26));
    } else {
      holder = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.22, 6), mat(0x3a2a1c));
      pos = new THREE.Vector3(x + dx * 0.52, 0.72, z + dz * 0.52);
      holder.position.copy(pos);
      holder.rotation.set(dz * 0.5, 0, -dx * 0.5);
      flame.position.copy(pos).add(new THREE.Vector3(dx * 0.06, 0.15, dz * 0.06));
    }
    const size = flame.scale.x;
    const light = new THREE.PointLight(colors.light, 6, 7, 1.6);
    const out = lamp ? 0.5 : 0.3; // a lamp's light stands off its holder, so it doesn't glare on it
    light.position.copy(flame.position).add(new THREE.Vector3(dx * out, 0.2, dz * out));
    const halo = createTorchHaloSprite(colors.light, 1.15);
    if (halo) {
      halo.position.copy(flame.position).add(new THREE.Vector3(0, 0.06, 0));
      this.group.add(halo);
    }
    this.group.add(holder, flame, light);
    const cell = this.addToCell(x, z, holder, flame);
    this.torches.push({ light, seed: x * 7.3 + z * 3.1, cell, flame, size, home: light.position.clone(), floor: new THREE.Vector3(x + dx * 1.1, 0.2, z + dz * 1.1) });
    this.motes.add(flame.position, () => cell.f);
  }

  /** Stone frame and a wooden door that swings open on its hinge. */
  addDoor({ x, z, open, barred }) {
    // Doors span between the walls on either side of them.
    const alongX = this.grid.isWall(x - 1, z) || this.grid.isWall(x + 1, z);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    if (!alongX) g.rotation.y = Math.PI / 2;
    if (this.kit) g.scale.y = KIT_WALL / 0.78;
    this.group.add(g);
    const stone = mat(0x7d766f);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7, 0.3), stone);
      post.position.set(s * 0.47, 0.35, 0);
      post.castShadow = true;
      g.add(post);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.12, 0.32), stone);
    lintel.position.y = 0.72;
    g.add(lintel);
    const hinge = new THREE.Group();
    hinge.position.set(-0.41, 0, 0);
    g.add(hinge);
    const wood = mat(0x6b4524);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.64, 0.07), wood);
    panel.position.set(0.41, 0.32, 0);
    panel.castShadow = true;
    hinge.add(panel);
    for (const y of [0.15, 0.49]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.05, 0.08), mat(0x3b3b40, { metalness: 0.6, roughness: 0.5 }));
      band.position.set(0.41, y, 0);
      hinge.add(band);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 6, 12), mat(0xb08a3a, { metalness: 0.8, roughness: 0.3 }));
    ring.position.set(0.7, 0.32, 0.05);
    hinge.add(ring);
    // Rules 8: the bar a hero drops across it, shown while it's barred.
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.11, 0.26), mat(0xa8763c)); // through the door: seen from either side
    bar.position.set(0, 0.36, 0);
    bar.castShadow = true;
    bar.visible = !!barred;
    g.add(bar);
    if (open) hinge.rotation.y = -1.7;
    this.addToCell(x, z, g);
    return { hinge, bar };
  }

  async openDoor(x, z) {
    const d = this.doors.get(key(x, z));
    if (!d || d.opened) return;
    d.opened = true;
    d.bar.visible = false;
    this.haze?.doorBeam(x, z, liftAt(x, z)); // a dark room's light falls through (haze.js)
    if (calm()) {
      await tween(300, (t) => { d.hinge.rotation.y = -1.7 * t; }, easeOut);
      return;
    }
    keepAwake(900);
    // The latch rattles and the door sticks, then it swings wide, knocks back off the wall a
    // little and settles; grit sifts from the lintel and dust rises where it scraped.
    await tween(140, (t) => { d.hinge.rotation.y = -0.05 * Math.sin(t * Math.PI * 3) * (1 - t); }, linear);
    this.sift(x, z, 0.9);
    await tween(380, (t) => { d.hinge.rotation.y = -1.82 * t; }, (t) => t < 0.15 ? t * t * 6.67 * 0.15 : easeOut(t));
    dustFx(this.stage.scene, { x, z }, { count: 8, size: 0.4, y: liftAt(x, z) });
    await tween(260, (t) => { d.hinge.rotation.y = -1.82 + 0.14 * Math.sin(t * Math.PI) * (1 - t * 0.4) + 0.12 * t; }, easeOut);
  }

  /** Grit trickling down from height `y` over (x, z), for a door or gate that's moved. */
  sift(x, z, y) {
    if (calm()) return;
    const n = 14;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const grit = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xb8aa96, size: 2.5, sizeAttenuation: false, transparent: true, opacity: 0.9, depthWrite: false }));
    grit.frustumCulled = false;
    this.group.add(grit);
    const floor = liftAt(x, z);
    const bits = Array.from({ length: n }, () => ({ x: x + (Math.random() - 0.5) * 0.8, z: z + (Math.random() - 0.5) * 0.3, at: Math.random() * 0.4 }));
    const pos = geo.attributes.position;
    tween(900, (t) => {
      bits.forEach((b, i) => {
        const k = Math.max(0, Math.min(1, (t - b.at) / 0.6));
        pos.setXYZ(i, b.x, floor + y - y * k * k, b.z);
      });
      pos.needsUpdate = true;
      grit.material.opacity = 0.9 * Math.min(1, (1 - t) * 3);
    }, linear).then(() => {
      this.group.remove(grit);
      geo.dispose();
      grit.material.dispose();
    });
  }

  /** Rules 8: a hero swings the door shut and drops its bar. */
  async shutDoor(x, z) {
    const d = this.doors.get(key(x, z));
    if (!d) return;
    const from = d.hinge.rotation.y;
    d.opened = false;
    if (calm()) {
      if (from) await tween(360, (t) => { d.hinge.rotation.y = from * (1 - t); }, easeOut);
      d.bar.visible = true;
      return;
    }
    keepAwake(1200);
    // Slammed: it gathers speed, bangs into the frame and shivers, then the bar drops across.
    if (from) await tween(320, (t) => { d.hinge.rotation.y = from * (1 - t * t); }, linear);
    this.sift(x, z, 0.9);
    dustFx(this.stage.scene, { x, z }, { count: 6, size: 0.35, y: liftAt(x, z) });
    await tween(200, (t) => { d.hinge.rotation.y = -0.06 * Math.sin(t * Math.PI * 2) * (1 - t); }, linear);
    d.bar.visible = true;
    await tween(240, (t) => { d.bar.position.y = 0.36 + 0.3 * (1 - t) ** 2 + 0.025 * Math.sin(Math.min(1, t * 1.4) * Math.PI) * (t > 0.7 ? 1 : 0); }, linear);
    d.bar.position.y = 0.36;
  }

  /** The bar breaks (a monster forced the door). */
  breakBar(x, z) {
    const d = this.doors.get(key(x, z));
    if (d) d.bar.visible = false;
  }

  addChest({ x, z, opened, loot = [] }) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.PI / 4;
    g.userData.tile = { x, z };
    g.add(contactShadow(0.82, 0.48));
    this.pickables.push(g);
    this.group.add(g);
    // From the kit: the one heaped with coins when it holds a magic item.
    const rich = loot.some((l) => l !== 'potion');
    const model = this.kit ? piece(rich ? 'chest_gold' : 'chest') : null;
    if (model) {
      model.scale.setScalar(0.4);
      model.position.z = -0.14; // the model's pivot sits behind its middle
      g.add(model);
      const lid = model.getObjectByName(rich ? 'chest_gold_lid' : 'chest_lid');
      const shine = new SpellLight(0xffc860, 0, 2, 2);
      shine.position.set(0, 0.45, 0);
      g.add(shine);
      if (opened) lid.rotation.x = -1.9;
      this.addToCell(x, z, g);
      return { g, lid, shine, opened: !!opened };
    }
    const wood = mat(0x7a4a24);
    const iron = mat(0x3d3a38, { metalness: 0.6, roughness: 0.5 });
    const gold = mat(0xd9aa3a, { metalness: 0.85, roughness: 0.3 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.4), wood);
    box.position.y = 0.15;
    box.castShadow = box.receiveShadow = true;
    g.add(box);
    for (const s of [-1, 1]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.31, 0.41), iron);
      band.position.set(s * 0.2, 0.15, 0);
      g.add(band);
    }
    const lid = new THREE.Group();
    lid.position.set(0, 0.3, -0.2);
    g.add(lid);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), wood);
    top.position.z = 0.2;
    top.castShadow = true;
    lid.add(top);
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.03), gold);
    lock.position.set(0, 0.0, 0.41);
    lid.add(lock);
    const shine = new SpellLight(0xffc860, 0, 2, 2);
    shine.position.set(0, 0.45, 0);
    g.add(shine);
    if (opened) lid.rotation.x = -1.9;
    this.addToCell(x, z, g);
    return { g, lid, shine, opened: !!opened };
  }

  /** The chest was a mimic: its prop goes, the monster's figure takes its place. */
  removeChest(x, z) {
    const k = key(x, z);
    const c = this.chests.get(k);
    if (!c) return;
    this.chests.delete(k);
    disposeObj(c.g);
    const cell = this.cells.get(k);
    if (cell) cell.objects = cell.objects.filter((o) => o !== c.g);
    this.pickables = this.pickables.filter((p) => p !== c.g);
  }

  /**
   * A lair action shakes the room: the torches gutter and dust sifts down from the ceiling over
   * what the party can see, raising puffs where it lands. Reduced motion: only the guttering.
   */
  /** A blast's shockwave through the room's mist, haze and dust (gust.js), drawn only. */
  gust(at, radius = 3, strength = 0.6) {
    const ms = gust(at.x, at.z, radius, strength);
    if (ms) keepAwake(ms);
  }

  async lairShake(ms = 1500) {
    tween(ms, (t) => { this.torchDim = 1 - 0.55 * Math.sin(Math.PI * t) * (0.8 + 0.2 * Math.sin(t * 40)); }, linear)
      .then(() => { this.torchDim = 1; });
    if (calm()) return;
    const seen = [];
    for (const [k, cell] of this.cells) {
      const [x, z] = k.split(',').map(Number);
      if (cell.f > 0.6 && !this.grid.isWall(x, z) && !this.grid.chasms?.has(k)) seen.push([x, z]);
    }
    if (!seen.length) return;
    const spots = Array.from({ length: Math.min(14, seen.length) }, () => seen[Math.floor(Math.random() * seen.length)]);
    const n = spots.length * 6;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const grit = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xb8aa96, size: 3, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false }));
    grit.frustumCulled = false;
    this.group.add(grit);
    const motes = Array.from({ length: n }, (_, i) => {
      const [x, z] = spots[Math.floor(i / 6)];
      return { x: x + (Math.random() - 0.5) * 0.7, z: z + (Math.random() - 0.5) * 0.7, floor: liftAt(x, z), at: Math.random() * 0.35, v: 0.8 + Math.random() * 0.5 };
    });
    spots.slice(0, 5).forEach(([x, z], i) => wait(500 + i * 90).then(() => dustFx(this.stage.scene, { x, z }, { count: 6, size: 0.4, y: liftAt(x, z) })));
    const pos = geo.attributes.position;
    await tween(ms, (t) => {
      motes.forEach((m, i) => {
        const k = Math.max(0, Math.min(1, (t - m.at) / (0.6 * m.v)));
        pos.setXYZ(i, m.x, 2.6 - (2.6 - m.floor) * k * k, m.z);
      });
      pos.needsUpdate = true;
      grit.material.opacity = 0.85 * Math.min(1, (1 - t) * 4);
    }, linear);
    this.group.remove(grit);
    geo.dispose();
    grit.material.dispose();
  }

  async openChest(x, z, { gold = false } = {}) {
    const c = this.chests.get(key(x, z));
    if (!c) return;
    c.opened = true; // no more glints (sparkle.js)
    if (calm()) {
      await tween(500, (t) => {
        c.lid.rotation.x = -1.9 * t;
        c.shine.intensity = Math.sin(t * Math.PI) * 6 + t * 1;
      }, easeOut);
      tween(1500, (t) => { c.shine.intensity = 1 - t; });
      return;
    }
    keepAwake(2200);
    // The lid sticks and the chest jolts, the lid cracks open on a glow from inside, then flies
    // back past open and drops onto its hinge; light rises out of it, golden over treasure.
    const tilt = c.g.rotation.z;
    await tween(180, (t) => {
      c.lid.rotation.x = -0.12 * Math.sin(t * Math.PI);
      c.g.rotation.z = tilt + 0.05 * Math.sin(t * Math.PI * 3) * (1 - t);
      c.shine.intensity = t * 1.5;
    }, linear);
    c.g.rotation.z = tilt;
    if (gold) wait(250).then(() => glintFx(this.stage.scene, { x, z }, { y: liftAt(x, z) + 0.3 }));
    this.chestGlow(x, z, gold);
    this.chestCoins(x, z, gold);
    await tween(420, (t) => {
      c.lid.rotation.x = -2.1 * t;
      c.shine.intensity = 1.5 + Math.sin(t * Math.PI) * 6;
    }, easeOut);
    await tween(220, (t) => { c.lid.rotation.x = -2.1 + 0.2 * t + 0.06 * Math.sin(t * Math.PI); }, easeOut);
    tween(1500, (t) => { c.shine.intensity = 1.5 * (1 - t); });
  }

  /** Spinning 3D gold coins bursting out of an opened chest and bouncing on the floor. */
  chestCoins(x, z, gold) {
    if (calm()) return;
    const count = gold ? 10 : 6;
    const floorY = liftAt(x, z) + 0.015;
    const matCoin = new THREE.MeshStandardMaterial({
      color: 0xffd54f, emissive: 0xc98a18, emissiveIntensity: 0.45,
      metalness: 0.85, roughness: 0.22, transparent: true, opacity: 1,
    });
    const coins = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(COIN_GEO, matCoin);
      m.position.set(x, floorY + 0.3, z);
      m.userData.noAO = true;
      m.raycast = () => {};
      this.stage.scene.add(m);
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const spd = 0.55 + Math.random() * 0.65;
      coins.push({
        m,
        vx: Math.cos(a) * spd,
        vy: 1.9 + Math.random() * 1.1,
        vz: Math.sin(a) * spd,
        rx: 6 + Math.random() * 8,
        rz: 5 + Math.random() * 7,
      });
    }
    let prev = 0;
    tween(1350, (t) => {
      const dt = Math.min(0.05, (t - prev) * 1.35);
      prev = t;
      for (const c of coins) {
        c.vy -= 6.8 * dt;
        c.m.position.x += c.vx * dt;
        c.m.position.y += c.vy * dt;
        c.m.position.z += c.vz * dt;
        if (c.m.position.y < floorY) {
          c.m.position.y = floorY;
          c.vy = Math.abs(c.vy) * 0.42;
          c.vx *= 0.72;
          c.vz *= 0.72;
        }
        c.m.rotation.x += c.rx * dt;
        c.m.rotation.z += c.rz * dt;
      }
      if (t > 0.68) matCoin.opacity = Math.max(0, 1 - (t - 0.68) / 0.32);
    }, linear).then(() => {
      for (const c of coins) this.stage.scene.remove(c.m);
      matCoin.dispose();
    });
  }

  /** A column of light rising out of an opened chest, fading as it goes. */
  chestGlow(x, z, gold) {
    const tex = (this.glowTex ??= (() => {
      const cv = document.createElement('canvas');
      cv.width = 4;
      cv.height = 64;
      const g = cv.getContext('2d');
      const grad = g.createLinearGradient(0, 64, 0, 0);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.4, 'rgba(255,255,255,0.35)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 4, 64);
      return new THREE.CanvasTexture(cv);
    })());
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.2, 1.1, 16, 1, true),
      new THREE.MeshBasicMaterial({ map: tex, color: gold ? 0xffc860 : 0xffe2b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
    );
    const y0 = liftAt(x, z) + 0.3;
    beam.position.set(x, y0, z);
    beam.renderOrder = 4;
    this.group.add(beam);
    const peak = gold ? 0.5 : 0.28;
    tween(1600, (t) => {
      beam.material.opacity = peak * Math.min(1, t * 5) * (1 - t) ** 1.5;
      beam.scale.y = 0.4 + t * 0.9;
      beam.position.y = y0 + beam.scale.y * 0.55;
    }, linear).then(() => {
      this.group.remove(beam);
      beam.geometry.dispose();
      beam.material.dispose();
    });
  }

  /** A stair well going down into darkness, lit up once the level is cleared. */
  addStairs({ x, z }) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    this.group.add(g);
    const pit = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.6, 0.98), mat(0x07060a));
    pit.position.y = -0.5;
    g.add(pit);
    const stone = [mat(0x5b524a), mat(0x4b433c)];
    for (let i = 0; i < 5; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.19), stone[i % 2]);
      step.position.set(0, -0.04 - i * 0.08, 0.39 - i * 0.19);
      step.receiveShadow = true;
      g.add(step);
    }
    const rim = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.56, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), mat(0x8a7a5a));
    rim.position.y = 0.005;
    rim.scale.setScalar(Math.SQRT2 * 0.9);
    g.add(rim);
    const light = new SpellLight(0x7fb0ff, 0, 3, 1.5);
    light.position.y = 0.4;
    g.add(light);
    this.addToCell(x, z, g);
    return { light, lit: false };
  }

  /**
   * A flight of steps on a linked stair at (x, z): down into a dark well (`down`, on the upper
   * floor) or up into the wall (on the lower floor). It runs into a wall on the far side from the
   * camera, so the steps show, else toward the stair at its other end (`toward`).
   */
  addFlight({ x, z }, toward, down, grid) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const [dx, dz] = [[0, -1], [-1, 0]].find(([a, b]) => grid.isWall(x + a, z + b)) ?? [Math.sign(toward.x - x), Math.sign(toward.z - z)];
    g.rotation.y = Math.atan2(-dx, -dz);
    this.flights.set(key(x, z), { dx, dz, down });
    this.group.add(g);
    const stone = [mat(0x5b524a), mat(0x4b433c)];
    if (down) {
      const pit = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.6, 0.98), mat(0x07060a));
      pit.position.y = -0.5;
      g.add(pit);
    } else {
      const floor = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.1, 0.98), mat(0x2c2622));
      floor.position.y = -0.05;
      floor.receiveShadow = true;
      g.add(floor);
    }
    for (let i = 0; i < 5; i++) {
      const h = down ? 0.08 : 0.12 * (i + 1);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.96, h, 0.19), stone[i % 2]);
      step.position.set(0, down ? -0.04 - i * 0.08 : h / 2, 0.39 - i * 0.19);
      step.castShadow = !down;
      step.receiveShadow = true;
      g.add(step);
    }
    if (!down) this.makeGodRay(x, z, 1);
    this.addToCell(x, z, g);
  }

  /** The flight of steps on a linked stair: { dx, dz } toward its far end, and `down` for a well. */
  flightAt(x, z) {
    return this.flights?.get(key(x, z)) ?? null;
  }

  lightStairs() {
    if (this.stairs) this.stairs.lit = true;
  }

  /** Shows a revealed trap's pressure plate; with `sprung`, spikes shoot up. */
  async showTrap(trap) {
    const k = key(trap.x, trap.z);
    let t = this.traps.get(k);
    if (!t && trap.pit) t = this.addPit(trap, k);
    if (!t) {
      const g = new THREE.Group();
      g.position.set(trap.x, 0, trap.z);
      this.group.add(g);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.02, 0.7), mat(0x3a3430));
      plate.position.y = 0.01;
      const edge = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.46, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xff6a3a, transparent: true, opacity: 0.6, depthWrite: false }));
      edge.position.y = 0.022;
      g.add(plate, edge);
      const spikes = new THREE.Group();
      const steel = mat(0xb8bcc4, { metalness: 0.8, roughness: 0.3 });
      for (let i = 0; i < 9; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.32, 6), steel);
        spike.position.set(((i % 3) - 1) * 0.2, 0.16, (Math.floor(i / 3) - 1) * 0.2);
        spikes.add(spike);
      }
      spikes.position.y = -0.34;
      g.add(spikes);
      t = { g, edge, spikes, sprung: false, lo: -0.34 };
      const kitTrap = this.kit ? piece('floor_tile_big_spikes') : null;
      if (kitTrap) {
        // The kit's spike plate is two tiles wide: scale it to one; its spikes start sunk.
        g.remove(plate, spikes);
        kitTrap.scale.setScalar(0.25);
        kitTrap.position.y = 0.004;
        g.add(kitTrap);
        t.spikes = kitTrap.getObjectByName('spikes') ?? spikes;
        t.lo = -2.1;
        t.spikes.position.y = t.lo;
      }
      this.traps.set(k, t);
      const cell = this.addToCell(trap.x, trap.z, g);
      cell.applied = null; // apply the tile's current brightness to the new meshes
      this.fogDirty = true;
      t.cell = cell;
    }
    if (trap.rigged && !trap.sprung && !t.rigged) this.rigTrap(trap);
    if (t.pit) {
      if (trap.sprung && !t.sprung) { // the planks drop away
        t.sprung = true;
        await tween(220, (p) => { t.lid.position.y = 0.02 - p * 0.6; t.lid.rotation.z = p * 0.9; }, easeOut);
        t.lid.visible = false;
      }
      return;
    }
    if (trap.sprung && !t.sprung) {
      t.sprung = true;
      t.edge.material.color.set(0x888888);
      t.cell.mats.find((e) => e.m === t.edge.material)?.base.set(0x888888);
      await tween(110, (p) => { t.spikes.position.y = t.lo * (1 - p); }, easeOut);
    }
  }

  /** Rules 10: a pit trap: a black hole under rotten planks, its edge marked once found. */
  addPit(trap, k) {
    const g = new THREE.Group();
    g.position.set(trap.x, 0, trap.z);
    this.group.add(g);
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78).rotateX(-Math.PI / 2), mat(0x080605, { roughness: 1 }));
    hole.position.y = 0.006;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.76), mat(0x5a4632));
    lid.position.y = 0.02;
    const edge = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.46, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff6a3a, transparent: true, opacity: 0.6, depthWrite: false }));
    edge.position.y = 0.04;
    g.add(hole, lid, edge);
    const t = { g, edge, lid, pit: true, sprung: false };
    this.traps.set(k, t);
    const cell = this.addToCell(trap.x, trap.z, g);
    cell.applied = null;
    this.fogDirty = true;
    t.cell = cell;
    return t;
  }

  /** Rules 8: a disarmed trap, reset against the monsters: its edge turns from red to green. */
  rigTrap(trap) {
    const t = this.traps.get(key(trap.x, trap.z));
    if (!t || t.sprung) return;
    t.rigged = true;
    t.edge.material.color.set(0x6ad06a);
    t.cell?.mats.find((e) => e.m === t.edge.material)?.base.set(0x6ad06a);
  }

  /** Lower the spikes again after the victim has moved on. */
  async retractTrap(trap) {
    const t = this.traps.get(key(trap.x, trap.z));
    if (t && !t.pit) await tween(500, (p) => { t.spikes.position.y = t.lo * p; }, easeInOut);
  }

  /**
   * The rune circle of area spell `id` round tile `at` (`radius` tiles out), or none with no
   * `at`. Drawn under the figures, over the floor's tint.
   */
  setRunes(at, radius = 1, id = null) {
    if (!at) {
      this.runes.visible = false;
      return;
    }
    const size = (radius + 0.5) * 2;
    this.runes.scale.set(size, 1, size);
    this.runes.position.set(at.x, liftAt(at.x, at.z) + 0.02, at.z);
    this.runes.material.color.setHex(RUNE_COLORS[id] ?? 0xffd36b);
    this.runes.userData.alpha = 0.8;
    this.runes.visible = this.overlaysOn !== false;
  }

  /** A monster's area spell: its circle flares up where it will land, then the spell follows. */
  async flashRunes(at, radius, id) {
    this.setRunes(at, radius, id);
    keepAwake(700);
    await tween(calm() ? 350 : 550, (t) => {
      const s = (radius + 0.5) * 2 * (calm() ? 1 : 0.6 + 0.4 * easeOut(Math.min(1, t * 2)));
      this.runes.scale.set(s, 1, s);
      this.runes.userData.alpha = 0.9 * Math.min(1, t * 4);
    }, linear);
    this.setRunes(null);
  }

  clearHighlights() {
    this.setRunes(null);
    if (this.chainBadge) {
      this.group.remove(this.chainBadge);
      this.chainBadge.material.map?.dispose();
      this.chainBadge.material.dispose();
      this.chainBadge = null;
    }
    for (const l of this.layers) l.clear();
  }

  /** Show or hide the tile highlights and threats (not ice) without forgetting them: photo mode. */
  /**
   * Torch shadows (desktop with Glow): the torch nearest `at` (the figure whose turn it is)
   * throws the figures' and walls' shadows across the floor. Only ever one torch casts, so
   * moving it from torch to torch keeps the shaders' light count and nothing recompiles.
   */
  setTorchShadow(on, at = null) {
    let best = null;
    if (on && this.torches.length) {
      const from = at ?? this.torches[0].home;
      let d = Infinity;
      for (const t of this.torches) {
        const e = Math.hypot(t.home.x - from.x, t.home.z - from.z);
        if (e < d) { d = e; best = t; }
      }
    }
    for (const t of this.torches) {
      const want = t === best;
      if (t.light.castShadow === want) continue;
      t.light.castShadow = want;
      if (want) {
        const sh = t.light.shadow;
        sh.mapSize.set(512, 512);
        sh.camera.near = 0.05;
        sh.camera.far = 7;
        sh.bias = -0.004;
        sh.radius = 4;
      }
    }
    this.stage.renderer.shadowMap.needsUpdate = true;
  }

  /** Reflections in the water on or off (reflect.js; with the Glow setting). */
  setReflections(on) {
    this.haze?.setShafts(on); // the shafts of light go with the Glow setting too
    if (!on || !this.grid.water?.size) {
      this.mirror?.dispose();
      this.mirror = null;
      return;
    }
    if (this.mirror) return;
    const tiles = [...this.grid.water].map((k) => k.split(',').map(Number));
    const floor = [];
    const at = new THREE.Vector3();
    this.group.updateWorldMatrix(true, true);
    this.group.traverse((o) => { if (o.isMesh && !o.userData.notFloor && o.getWorldPosition(at).y < 0.03) floor.push(o); });
    this.mirror = new WaterMirror(this.group, tiles, rippleMap(), this.stage.renderer, floor);
  }

  /** `unit` steps from tile `a` to `b`: it may leave footprints and kick what lies there. */
  tread(unit, a, b) {
    this.tracks.step(unit, a, b);
    // Sand or snow puffs up under a step in sight (none in water, from fliers, under reduced motion).
    const puff = PUFF[this.act];
    if (puff && Tracks.walks(unit) && !calm() && (this.cells.get(key(Math.round(b.x), Math.round(b.z)))?.target ?? 0) > 0.5
      && !this.grid.water?.has(key(Math.round(b.x), Math.round(b.z)))) {
      dustFx(this.stage.scene, b, { count: 4, size: 0.22, color: puff, y: liftAt(Math.round(b.x), Math.round(b.z)), life: 520 });
    }
    this.water.step(unit, a, b);
    this.glowcaps?.step(b);
    if (!unit.flies) this.clutter?.kick(a, b);
    // Rime left by a frost spell cracks under the step, with a glint of ice chips (marks.js).
    if (!unit.flies && this.marks?.step(b.x, b.z) && !calm()) {
      dustFx(this.stage.scene, b, { count: 5, size: 0.18, color: 0xdff2ff, y: liftAt(Math.round(b.x), Math.round(b.z)), life: 420 });
    }
  }

  showOverlays(on) {
    this.overlaysOn = on;
    if (!on) this.runes.visible = false;
    for (const l of [...this.layers, this.threatMelee, this.threatRanged, this.threatFar, this.spot, this.heard]) l.material.visible = on;
  }

  /** Rules 19: render glowing 3D crimson warning rune circles + beams for telegraphed Boss Hazard Zones. */
  setHazards(hazards = []) {
    if (this.hazardGroup) {
      this.group.remove(this.hazardGroup);
      this.hazardGroup.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
      this.hazardGroup = null;
    }
    if (!hazards?.length) return;
    const grp = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(0.32, 0.45, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const innerGeo = new THREE.RingGeometry(0.14, 0.22, 6);
    innerGeo.rotateX(-Math.PI / 2);
    const beamGeo = new THREE.CylinderGeometry(0.28, 0.42, 1.25, 12, 1, true);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const hz of hazards) {
      for (const t of hz.tiles ?? []) {
        const ly = liftAt(t.x, t.z);
        const outer = new THREE.Mesh(ringGeo, ringMat);
        outer.position.set(t.x, ly + 0.045, t.z);
        const inner = new THREE.Mesh(innerGeo, ringMat);
        inner.position.set(t.x, ly + 0.05, t.z);
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.set(t.x, ly + 0.65, t.z);
        grp.add(outer, inner, beam);
      }
    }
    this.hazardGroup = grp;
    this.group.add(grp);
  }

  dispose() {
    this.setHazards([]);
    this.disposed = true;
    clearTimeout(this.creakTimer);
    this.group.traverse((o) => {
      if (!o.geometry?.userData?.shared) o.geometry?.dispose();
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) if (m && !m.userData?.shared) m.dispose();
    });
    for (const m of this.instMeshes) m.dispose();
    for (const l of [...this.layers, this.threatMelee, this.threatRanged, this.threatFar, this.spot, this.heard, this.ice, this.fire, this.caltrops, this.cracksAbove, this.grease, this.blackIce, this.bridgeLayer]) {
      l.geometry.dispose();
      l.mesh?.dispose();
    }
    this.stage.tickers.delete(this.tick);
    this.echoesDispose?.();
    this.riseId = -1;
    this.life?.dispose();
    this.tracks.dispose();
    this.mirror?.dispose();
    rising.clear();
    this.motes.dispose();
    this.atmosphere.dispose();
    this.chasmMistMat?.dispose();
    this.chasmGlowMat?.dispose();
    this.godRayMat?.dispose();
    this.wisps.dispose();
  }
}
