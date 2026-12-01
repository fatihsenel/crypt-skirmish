// Haze and light shafts, drawn only. A slow mist drifts in two layers down every chasm shaft and
// low over the lower hall's floor; with the Glow setting, a soft shaft of light leans out from
// each torch and rises over each lit brazier, flickering with its flame. Under calm() the mist
// holds still and the shafts stay steady. A door opened onto a room not yet seen lets that
// room's light fall through it for a few seconds (`doorBeam`): a slanting sheet of light, a pool
// on the floor and dust turning in it.

import * as THREE from 'three';
import { calm, tween, linear, keepAwake } from './tween.js';
import { push } from './gust.js';

let mistTex = null;
let shaftTex = null;

/** Soft cloudy noise that tiles: blurred blobs on a transparent canvas. */
function mistTexture() {
  if (mistTex) return mistTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  let s = 1234567;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    const x = rnd() * 128;
    const y = rnd() * 128;
    const r = 10 + rnd() * 26;
    for (const [ox, oy] of [[0, 0], [128, 0], [-128, 0], [0, 128], [0, -128]]) { // wraps at the edges
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, `rgba(255,255,255,${0.16 + rnd() * 0.12})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  mistTex = new THREE.CanvasTexture(c);
  mistTex.wrapS = mistTex.wrapT = THREE.RepeatWrapping;
  return mistTex;
}

/** A shaft of light: bright at its source, fading along its length and toward its sides. */
function shaftTexture() {
  if (shaftTex) return shaftTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(64, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 64; x++) {
      const along = y / 127; // 0 at the source
      const across = Math.abs(x - 31.5) / 31.5;
      const width = 0.35 + along * 0.65; // it widens as it goes
      const side = Math.max(0, 1 - across / width);
      const a = Math.max(0, Math.pow(side, 1.6)) * Math.max(0, Math.pow(1 - along, 1.3));
      const i = (y * 64 + x) * 4;
      img.data[i] = 255;
      img.data[i + 1] = 200;
      img.data[i + 2] = 140;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  shaftTex = new THREE.CanvasTexture(c);
  shaftTex.colorSpace = THREE.SRGBColorSpace;
  return shaftTex;
}

let haloTex = null;
/** A soft round glow, white (the material's colour tints it). */
function haloTexture() {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  haloTex = new THREE.CanvasTexture(c);
  haloTex.colorSpace = THREE.SRGBColorSpace;
  return haloTex;
}

const MIST_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const SHAFT_GEO = new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0); // hangs from its top edge
MIST_GEO.userData.shared = SHAFT_GEO.userData.shared = true;

export class Haze {
  /** `board` gives the grid, its cells (fog) and the group to draw into. */
  constructor(board) {
    this.board = board;
    this.layers = [];
    this.mists = []; // { mesh, k, base }
    this.shafts = []; // { mesh, cell, seed, base }
    const tex = mistTexture();
    // Two layers of one texture, drifting different ways (each its own copy of the offsets).
    for (const [drift, color] of [[[0.012, 0.007], 0x8a8f9c], [[-0.008, 0.011], 0x6d7280]]) {
      const map = tex.clone();
      map.needsUpdate = true;
      this.layers.push({ map, drift });
      this.layers.at(-1).material = new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0.55, depthWrite: false, fog: false });
    }
    const g = board.grid;
    for (const k of g.chasms) this.addMist(k, [-0.28, -0.6], 0.8);
    for (const k of g.lower ?? []) if (!g.chasms.has(k)) this.addMist(k, [0.06], 0.22);
  }

  /** Mist on tile `k` at each height in `ys`, at `strength` (0-1). A broken crack's shaft adds one. */
  addMist(k, ys, strength) {
    const [x, z] = k.split(',').map(Number);
    ys.forEach((y, i) => {
      const layer = this.layers[i % this.layers.length];
      const mesh = new THREE.Mesh(MIST_GEO, layer.material.clone());
      mesh.position.set(x, y, z);
      mesh.renderOrder = 2;
      mesh.userData.uv = [x, z]; // each tile samples its own part of the cloud, so neighbours join up
      mesh.raycast = () => {};
      this.board.group.add(mesh);
      this.mists.push({ mesh, k, base: strength * mesh.material.opacity });
    });
    this.applyUV();
  }

  /** The mist's texture spans tiles: shift each tile's UVs to its place in the cloud. */
  applyUV() {
    for (const { mesh } of this.mists) {
      if (mesh.geometry !== MIST_GEO) continue;
      const geo = MIST_GEO.clone();
      const [x, z] = mesh.userData.uv;
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + x) / 3, (uv.getY(i) - z) / 3);
      mesh.geometry = geo;
    }
  }

  /** Shafts of light at the torches and braziers, on (with the Glow setting) or off. */
  setShafts(on) {
    for (const s of this.shafts) {
      this.board.group.remove(s.mesh);
      s.mesh.material.dispose();
    }
    this.shafts = [];
    if (!on) return;
    const add = (pos, cell, seed, { w, h, tilt, yaw, base, lit, faces = false }) => {
      const mesh = new THREE.Mesh(SHAFT_GEO, new THREE.MeshBasicMaterial({
        map: shaftTexture(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
      }));
      mesh.position.copy(pos);
      mesh.scale.set(w, h, 1);
      mesh.rotation.set(tilt, yaw, 0, 'YXZ');
      mesh.renderOrder = 4;
      mesh.raycast = () => {};
      this.board.group.add(mesh);
      this.shafts.push({ mesh, cell, seed, base, lit, faces }); // `faces`: turns to the view
    };
    for (const t of this.board.torches) {
      const out = t.home.clone().sub(t.flame.position).setY(0).normalize(); // away from the wall
      // Down and out from the flame, onto the floor in front of the wall, seen edge-on to the camera.
      add(t.flame.position.clone().add(new THREE.Vector3(0, 0.05, 0)), t.cell, t.seed, {
        w: 0.9, h: 1.05, tilt: 0.55, yaw: Math.atan2(out.x, out.z) + Math.PI, base: 0.4, lit: () => true,
      });
    }
    for (const b of this.board.braziers.values()) {
      const at = b.g.position.clone().add(new THREE.Vector3(0, 0.74, 0));
      // A column of heat and light rising over the coals (turned over, it stands up from them).
      add(at, b.cell, b.seed, {
        w: 0.7, h: 0.9, tilt: Math.PI, yaw: Math.PI / 4, base: 0.3, lit: () => b.lit, faces: true,
      });
    }
  }

  /**
   * A door at (x, z) swung open: if one side is still dark to the party, its light falls through
   * the doorway onto the other side for a few seconds. `floor` is the tile's floor height.
   */
  doorBeam(x, z, floor = 0) {
    const g = this.board.grid;
    const f = (a, b) => this.board.cells.get(`${a},${b}`)?.f ?? 0;
    const open = (a, b) => !g.isWall(a, b);
    let dir = null;
    for (const [dx, dz] of [[1, 0], [0, 1]]) {
      if (!open(x + dx, z + dz) || !open(x - dx, z - dz)) continue;
      const fa = f(x + dx, z + dz);
      const fb = f(x - dx, z - dz);
      if (Math.abs(fa - fb) < 0.3) continue; // both sides seen (or neither): nothing new beyond
      dir = fa < fb ? [-dx, -dz] : [dx, dz]; // from the dark side into the lit one
    }
    if (!dir) return;
    const [dx, dz] = dir;
    const yaw = Math.atan2(dx, dz);
    const mat = () => new THREE.MeshBasicMaterial({
      map: shaftTexture(), color: 0xffe2b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    const group = new THREE.Group();
    group.position.set(x - dx * 0.45, floor, z - dz * 0.45); // the dark side's edge of the doorway
    group.rotation.y = yaw;
    // A sheet of light leaning in through the doorway from its top...
    const sheet = new THREE.Mesh(SHAFT_GEO, mat());
    sheet.position.y = 1.05;
    sheet.rotation.x = -0.95;
    sheet.scale.set(0.95, 2.1, 1);
    // ...and the pool it throws across the floor, widening as it goes.
    const pool = new THREE.Mesh(SHAFT_GEO, mat());
    pool.position.y = 0.025;
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(1.25, 2.6, 1);
    // ...the opening itself bright with it, seen from either side...
    const glow = new THREE.Mesh(SHAFT_GEO, mat());
    glow.position.set(0, 0.02, 0.02);
    glow.rotation.x = Math.PI; // stood on its source: brightest low in the opening
    glow.scale.set(0.8, 1.1, 1);
    // ...and a soft bloom of it in the doorway, facing the camera, so it shows from any side.
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: haloTexture(), color: 0xffd9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    halo.position.set(0, 0.6, 0.1);
    halo.scale.set(1.3, 1.6, 1);
    const n = calm() ? 0 : 22;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const dust = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xffe6c0, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    dust.frustumCulled = false;
    const motes = Array.from({ length: n }, () => ({
      along: Math.random() * 1.9, across: (Math.random() - 0.5) * 0.7, up: 0.08 + Math.random() * 0.9, ph: Math.random() * 6.3,
    }));
    for (const m of [sheet, pool, glow, halo, dust]) {
      m.renderOrder = 4;
      m.raycast = () => {};
      group.add(m);
    }
    this.board.group.add(group);
    const pos = geo.attributes.position;
    const ms = 4200;
    keepAwake(ms + 100);
    tween(ms, (t) => {
      // In as the door swings, held a moment, then gone as the eyes get used to it.
      const a = Math.min(1, t * 5) * Math.min(1, (1 - t) * 2.2);
      sheet.material.opacity = 0.75 * a;
      pool.material.opacity = 0.9 * a;
      glow.material.opacity = 1 * a;
      halo.material.opacity = 0.8 * a;
      dust.material.opacity = 0.9 * a;
      const s = t * ms / 1000;
      motes.forEach((m, i) => {
        const along = m.along + Math.sin(s * 0.6 + m.ph) * 0.08;
        // The beam's light lies lower the further it reaches: keep the dust inside it.
        const top = Math.max(0.12, 1.0 - along * 0.55);
        pos.setXYZ(i, m.across * (0.6 + along * 0.3) + Math.sin(s * 0.9 + m.ph) * 0.05, Math.min(m.up, top) + Math.sin(s * 0.7 + m.ph * 2) * 0.04, along);
      });
      pos.needsUpdate = true;
    }, linear).then(() => {
      this.board.group.remove(group);
      for (const m of [sheet, pool, glow, halo, dust]) m.material.dispose();
      geo.dispose();
    });
  }

  tick(t) {
    const still = calm();
    if (!still) for (const { map, drift } of this.layers) map.offset.set(t * drift[0], t * drift[1]);
    for (const m of this.mists) {
      const f = this.board.cells.get(m.k)?.f ?? 0;
      const [x, z] = m.mesh.userData.uv;
      const g = push(x, z); // a blast blows it aside and thins it (gust.js)
      m.mesh.position.x = x + g.dx * 1.3;
      m.mesh.position.z = z + g.dz * 1.3;
      m.mesh.material.opacity = m.base * f * (1 - g.clear);
      m.mesh.visible = f > 0.01;
    }
    const view = this.board.stage?.view?.();
    for (const s of this.shafts) {
      if (s.faces && view) s.mesh.rotation.y = Math.atan2(view.x, view.z); // a column faces the camera
      const flicker = still ? 1 : 0.85 + 0.1 * Math.sin(t * 9 + s.seed) + 0.05 * Math.sin(t * 23 + s.seed * 2);
      s.mesh.material.opacity = s.lit() ? s.base * flicker * s.cell.f * this.board.torchDim : 0;
      s.mesh.visible = s.mesh.material.opacity > 0.005;
    }
  }
}
