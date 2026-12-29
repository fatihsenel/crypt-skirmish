// Interactive Tactical Minimap (Item 3): live explored floor overview showing heroes,
// visible monsters, hazards (water, grease, ice, coals), Powder Kegs, chests, and stairs.
// Clicking any explored tile pans the 3D camera directly to that spot.

import '../styles/minimap.css';
import { key } from '../game/grid.js';

export class Minimap {
  constructor({ onPan, onToggle } = {}) {
    this.onPan = onPan;
    this.onToggle = onToggle;
    this.open = false;
    this.lastGame = null;
    this.lastBoard = null;
    this.transform = null;

    this.el = document.createElement('aside');
    this.el.id = 'minimap';
    this.el.hidden = true;
    this.el.setAttribute('aria-label', 'Tactical minimap');
    this.el.innerHTML = `
      <div class="mm-head">
        <span>Tactical Map</span>
        <button type="button" class="mm-close" aria-label="Close minimap">✕</button>
      </div>
      <canvas width="392" height="288" title="Click anywhere to pan the camera"></canvas>
      <div class="mm-legend">
        <span><i style="background:#4ade80"></i>Hero</span>
        <span><i style="background:#f87171"></i>Foe</span>
        <span><i style="background:#38bdf8"></i>Water</span>
        <span><i style="background:#f97316"></i>Fire/Keg</span>
        <span><i style="background:#facc15"></i>Chest</span>
      </div>
    `;
    document.body.append(this.el);

    this.canvas = this.el.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.el.querySelector('.mm-close').addEventListener('click', () => this.setOpen(false));
    this.canvas.addEventListener('click', (ev) => this.handleClick(ev));
  }

  setOpen(next) {
    this.open = !!next;
    this.el.hidden = !this.open;
    this.onToggle?.(this.open);
    if (this.open && this.lastGame) this.render(this.lastGame, this.lastBoard);
  }

  toggle() {
    this.setOpen(!this.open);
  }

  handleClick(ev) {
    if (!this.transform || !this.onPan) return;
    const rect = this.canvas.getBoundingClientRect();
    const px = ((ev.clientX - rect.left) / rect.width) * this.canvas.width;
    const py = ((ev.clientY - rect.top) / rect.height) * this.canvas.height;
    const { ox, oy, cell } = this.transform;
    const gx = Math.floor((px - ox) / cell);
    const gz = Math.floor((py - oy) / cell);
    if (this.lastGame?.grid?.inBounds(gx, gz)) this.onPan(gx, gz);
  }

  render(game, board) {
    this.lastGame = game;
    this.lastBoard = board;
    if (!this.open || !game?.grid) return;

    const { ctx, canvas } = this;
    const grid = game.grid;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const pad = 12;
    const cell = Math.max(4, Math.min((W - pad * 2) / grid.width, (H - pad * 2) / grid.height));
    const ox = Math.floor((W - grid.width * cell) / 2);
    const oy = Math.floor((H - grid.height * cell) / 2);
    this.transform = { ox, oy, cell };

    const burning = game.burningTiles?.() ?? new Set();
    const icy = game.icyTiles?.() ?? new Set();

    for (let z = 0; z < grid.height; z++) {
      for (let x = 0; x < grid.width; x++) {
        if (board && !board.isExplored(x, z)) continue;
        const k = key(x, z);
        const px = ox + x * cell;
        const py = oy + z * cell;
        if (grid.isSolid(x, z)) {
          ctx.fillStyle = '#18141e';
        } else if (burning.has(k)) {
          ctx.fillStyle = '#ea580c';
        } else if (game.grease?.has(k)) {
          ctx.fillStyle = '#92641a';
        } else if (game.frozen?.has(k) || icy.has(k)) {
          ctx.fillStyle = '#67c3e8';
        } else if (grid.water?.has(k)) {
          ctx.fillStyle = '#1d5b8c';
        } else if (grid.links?.has(k)) {
          ctx.fillStyle = '#7c3aed';
        } else {
          ctx.fillStyle = '#332c3b';
        }
        ctx.fillRect(px, py, Math.ceil(cell - 0.5), Math.ceil(cell - 0.5));
      }
    }

    // Chests & Powder Kegs
    for (const c of grid.chests?.values() ?? []) {
      if (c.opened || (board && !board.isExplored(c.x, c.z))) continue;
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + c.x * cell + cell * 0.2, oy + c.z * cell + cell * 0.2, cell * 0.6, cell * 0.6);
    }
    for (const p of grid.props?.values() ?? []) {
      if (p.kind !== 'keg' || (board && !board.isExplored(p.x, p.z))) continue;
      const cx = ox + (p.x + 0.5) * cell;
      const cy = oy + (p.z + 0.5) * cell;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(cx, cy - cell * 0.42);
      ctx.lineTo(cx + cell * 0.42, cy);
      ctx.lineTo(cx, cy + cell * 0.42);
      ctx.lineTo(cx - cell * 0.42, cy);
      ctx.closePath();
      ctx.fill();
    }

    // Living units (heroes + visible monsters)
    for (const u of game.units ?? []) {
      if (!u.alive || u.corpse) continue;
      if (u.team === 'monsters' && (u.hidden || (board && !board.isExplored(u.x, u.z)))) continue;
      const cx = ox + (u.x + 0.5) * cell;
      const cy = oy + (u.z + 0.5) * cell;
      const r = Math.max(3, cell * 0.36);
      ctx.fillStyle = u.team === 'heroes' ? '#4ade80' : '#f87171';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      if (game.current === u) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r + 2.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}
