// Per-Act ambient atmosphere particles: one lightweight THREE.Points draw call drifting gently
// over the board (crypt dust, grave-green spores, spectral wisps, desert sand, rising embers,
// or glacial snow). Skipped when calm() reduced motion is active.

import * as THREE from 'three';
import { calm } from './tween.js';

/** Per-act particle profile (matches actFor 0..5 in mood.js). */
export const ACT_ATMOSPHERE = [
  { name: 'dust', color: 0xc8d4ee, count: 44, size: 0.08, opacity: 0.32, vx: 0.08, vy: -0.14, vz: 0.05, sway: 0.12 },     // I: cold crypt dust
  { name: 'spores', color: 0x8ee6a2, count: 48, size: 0.1, opacity: 0.42, vx: 0.06, vy: 0.18, vz: -0.04, sway: 0.2 },     // II: catacomb spores
  { name: 'wisps', color: 0xc5a8ff, count: 46, size: 0.11, opacity: 0.44, vx: -0.05, vy: 0.22, vz: 0.06, sway: 0.24 },    // III: spectral violet wisps
  { name: 'sand', color: 0xf0c98a, count: 52, size: 0.085, opacity: 0.36, vx: 0.34, vy: -0.06, vz: 0.12, sway: 0.1 },     // IV: warm desert sand
  { name: 'embers', color: 0xff8a4c, count: 54, size: 0.105, opacity: 0.52, vx: 0.1, vy: 0.38, vz: -0.08, sway: 0.26 },   // V: rising forge embers
  { name: 'snow', color: 0xe6f2ff, count: 64, size: 0.11, opacity: 0.5, vx: 0.22, vy: -0.42, vz: 0.14, sway: 0.18 },      // VI: glacial snow flurries
];

let softDot = null;
function dotTexture() {
  if (softDot) return softDot;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  softDot = new THREE.CanvasTexture(c);
  return softDot;
}

export class Atmosphere {
  constructor(parent, grid, act = 0) {
    const cfg = ACT_ATMOSPHERE[act] ?? ACT_ATMOSPHERE[0];
    this.cfg = cfg;
    this.w = grid.width;
    this.h = grid.height;
    this.maxY = 4.2;
    this.minY = 0.15;

    const n = cfg.count;
    const pos = new Float32Array(n * 3);
    this.phase = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      // Deterministic spread so the room looks balanced immediately on load
      const s1 = Math.sin(i * 127.1 + act * 31.7) * 43758.5453;
      const s2 = Math.sin(i * 269.5 + act * 17.3) * 43758.5453;
      const s3 = Math.sin(i * 419.2 + act * 53.1) * 43758.5453;
      pos[i * 3] = (s1 - Math.floor(s1)) * this.w - 0.5;
      pos[i * 3 + 1] = this.minY + (s2 - Math.floor(s2)) * (this.maxY - this.minY);
      pos[i * 3 + 2] = (s3 - Math.floor(s3)) * this.h - 0.5;
      this.phase[i] = i * 1.37;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: cfg.color,
      size: cfg.size,
      map: dotTexture(),
      transparent: true,
      opacity: cfg.opacity,
      depthWrite: false,
      sizeAttenuation: false,
      blending: cfg.name === 'embers' || cfg.name === 'wisps' || cfg.name === 'spores' ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    // sizeAttenuation: false in OrthographicCamera expects CSS px; scale cleanly (~5-7 px)
    mat.size = cfg.size * 58;
    this.points = new THREE.Points(geo, mat);
    this.points.userData.noAO = true;
    this.points.userData.notFloor = true;
    this.points.raycast = () => {};
    parent.add(this.points);
    this.parent = parent;
  }

  tick(t, dt) {
    if (calm()) return;
    const pos = this.points.geometry.attributes.position.array;
    const { vx, vy, vz, sway } = this.cfg;
    const step = Math.min(dt, 0.1);
    for (let i = 0; i < this.phase.length; i++) {
      const k = i * 3;
      const ph = this.phase[i];
      let x = pos[k] + (vx + Math.sin(t * 0.9 + ph) * sway) * step;
      let y = pos[k + 1] + vy * step;
      let z = pos[k + 2] + (vz + Math.cos(t * 0.8 + ph) * sway) * step;
      if (x < -0.5) x += this.w + 1;
      else if (x > this.w + 0.5) x -= this.w + 1;
      if (z < -0.5) z += this.h + 1;
      else if (z > this.h + 0.5) z -= this.h + 1;
      if (y < this.minY) y = this.maxY;
      else if (y > this.maxY) y = this.minY;
      pos[k] = x;
      pos[k + 1] = y;
      pos[k + 2] = z;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }

  dispose() {
    this.parent.remove(this.points);
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
