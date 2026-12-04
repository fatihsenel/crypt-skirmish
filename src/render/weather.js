// What falls or drifts through a room's air by act (drawn only): snow sifting down in the Frozen
// Deep, glowing spores wandering up through the Nest, and in the Sunken Halls water seeping from
// the ceiling along the walls in thin curtains of drops, ringing the pools where they land. One
// point cloud a room, moved on the frames the stage draws anyway; each piece takes the fog of the
// tile it's over, so an unseen room shows nothing, and a blast blows them aside (`push`,
// gust.js). Reduced motion hides them.

import * as THREE from 'three';
import { key } from '../game/grid.js';
import { calm } from './tween.js';
import { push } from './gust.js';

const KINDS = {
  2: 'spores', // the Nest
  3: 'drips', // the Sunken Halls
  5: 'snow', // the Frozen Deep
};
const TOP = 3.2; // how high above the floor they start
const rand = (a, b) => a + Math.random() * (b - a);

function hash(x, z, salt) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(salt | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const maps = {};
/** A soft flake, a fuzzy spore or a falling bead drawn as a short streak. */
function sprite(kind) {
  if (maps[kind]) return maps[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  if (kind === 'drips') {
    const grad = g.createLinearGradient(0, 0, 0, 32);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.92, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(14, 0, 4, 32);
  } else {
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(kind === 'snow' ? 0.45 : 0.25, 'rgba(255,255,255,0.75)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
  }
  maps[kind] = new THREE.CanvasTexture(c);
  return maps[kind];
}

const LOOK = {
  snow: { size: 0.075, color: [0.9, 0.95, 1] }, // sizes in world units (a tile is 1)
  spores: { size: 0.085, color: [0.95, 1.15, 0.35] },
  drips: { size: 0.2, color: [0.85, 0.95, 1.05] },
};

export class Weather {
  /** `act`: the room's act (mood.js `actFor`); the Nest, the Sunken Halls and the Frozen Deep have some. */
  constructor(board, liftAt, act) {
    this.kind = KINDS[act] ?? null;
    this.bits = [];
    if (!this.kind) return;
    this.board = board;
    this.lift = liftAt;
    const grid = board.grid;
    const open = [];
    for (let z = 0; z < grid.height; z++) {
      for (let x = 0; x < grid.width; x++) {
        if (!grid.isSolid(x, z) && !grid.chasms?.has(key(x, z))) open.push([x, z]);
      }
    }
    if (!open.length) return;
    if (this.kind === 'drips') {
      // A few seeps along the walls, each a short curtain of strands.
      const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [x, z] of open) {
        if (hash(x, z, 77) > 0.16) continue;
        const side = sides.find(([dx, dz]) => grid.isWall(x + dx, z + dz));
        if (!side) continue;
        for (let i = 0; i < 4; i++) {
          const along = (hash(x, z, 80 + i) - 0.5) * 0.9;
          this.bits.push({
            x: x + side[0] * 0.38 + side[1] * along, z: z + side[1] * 0.38 + side[0] * along,
            tile: key(x, z), wet: !!grid.water?.has(key(x, z)), at: { x, z },
            period: rand(0.7, 1.9), ph: Math.random(), speed: rand(3.2, 4.2),
          });
        }
      }
    } else {
      const n = Math.min(this.kind === 'snow' ? 800 : 360, Math.round(open.length * (this.kind === 'snow' ? 3.2 : 1.4)));
      for (let i = 0; i < n; i++) {
        const [x, z] = open[Math.floor(Math.random() * open.length)];
        this.bits.push({
          x: x + rand(-0.5, 0.5), z: z + rand(-0.5, 0.5), y: rand(0, TOP), ph: rand(0, 6.3),
          speed: this.kind === 'snow' ? rand(0.3, 0.6) : rand(0.05, 0.13),
        });
      }
    }
    if (!this.bits.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.bits.length * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.bits.length * 3), 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 4, map: sprite(this.kind), vertexColors: true, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false,
    }));
    this.points.frustumCulled = false;
    this.points.raycast = () => {};
    this.points.renderOrder = 2;
    board.group.add(this.points);
    this.lastRing = 0;
  }

  fogAt(x, z) {
    return this.board.cells.get(key(Math.round(x), Math.round(z)))?.f ?? 0;
  }

  tick(t, dt) {
    if (!this.points) return;
    const still = calm();
    this.points.visible = !still;
    if (still) return;
    dt = Math.min(dt, 0.1);
    // Points are sized in the buffer's pixels, which an orthographic camera doesn't scale: the
    // size follows the zoom and the screen, so a flake is the same on a phone as on a desktop.
    const cam = this.board.stage?.camera;
    const gl = this.board.stage?.renderer;
    if (cam?.isOrthographicCamera && gl) {
      const perUnit = (gl.domElement.height * cam.zoom) / Math.max(1e-3, cam.top - cam.bottom);
      this.points.material.size = Math.max(1.5, LOOK[this.kind].size * perUnit);
    }
    const pos = this.points.geometry.attributes.position;
    const col = this.points.geometry.attributes.color;
    const [r, g, b] = LOOK[this.kind].color;
    const now = performance.now();
    this.bits.forEach((m, i) => {
      let x = m.x, y, z = m.z, a;
      if (this.kind === 'drips') {
        // Each strand lets a bead go every `period` s; it falls the room's height in under a second.
        const k = ((t / m.period) + m.ph) % 1;
        const fall = TOP / m.speed / m.period; // the part of the period spent falling
        const floor = this.lift(m.at.x, m.at.z);
        if (k > fall) {
          col.setXYZ(i, 0, 0, 0);
          if (!m.landed && m.wet && now - this.lastRing > 350 && this.fogAt(x, z) > 0.5) {
            this.board.water?.ring({ x, z }, 0);
            this.lastRing = now;
          }
          m.landed = true;
          return;
        }
        m.landed = false;
        y = floor + TOP * (1 - k / fall);
        a = Math.min(1, (k / fall) * 5);
      } else if (this.kind === 'snow') {
        m.y -= m.speed * dt;
        if (m.y < 0) m.y += TOP;
        const sway = Math.sin(t * 0.8 + m.ph) * 0.18;
        x = m.x + sway;
        z = m.z + Math.cos(t * 0.6 + m.ph) * 0.1;
        y = m.y;
        a = Math.min(1, m.y * 3, (TOP - m.y) * 2) * 0.85; // melts at the floor, gathers at the top
      } else {
        m.y += m.speed * dt;
        if (m.y > TOP - 0.6) m.y -= TOP - 0.6;
        x = m.x + Math.sin(t * 0.35 + m.ph) * 0.3;
        z = m.z + Math.cos(t * 0.28 + m.ph * 1.3) * 0.3;
        y = m.y + 0.15;
        a = Math.min(1, m.y * 2, (TOP - 0.6 - m.y) * 2) * (0.75 + 0.35 * Math.sin(t * 1.7 + m.ph * 2));
      }
      const p = push(x, z); // a blast blows them aside (gust.js)
      x += p.dx * 1.6;
      z += p.dz * 1.6;
      if (this.kind !== 'drips') y += this.lift(Math.round(x), Math.round(z));
      a *= this.fogAt(x, z);
      pos.setXYZ(i, x, y, z);
      col.setXYZ(i, r * a, g * a, b * a);
    });
    pos.needsUpdate = col.needsUpdate = true;
  }
}
