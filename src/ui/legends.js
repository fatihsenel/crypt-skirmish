// Hall of Legends — Class Prestige Ranks & Lifetime Hero Trophies modal (lazy-loaded by src/main.js).

import '../styles/legends.css';
import { Overlay } from './overlay.js';
import { LEGEND_CLASSES, loadLegends, prestigeFor } from '../game/legends.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'legends';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'lg-head');
  el.innerHTML = '<div class="overlay-card lg-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

export function openLegendsModal({ opener = null } = {}) {
  const p = ensurePanel();
  const card = el.querySelector('.lg-card');
  const data = loadLegends();
  const sorted = LEGEND_CLASSES.map((cls) => ({ ...data[cls], prestige: prestigeFor(data[cls].kills) }))
    .sort((a, b) => b.kills - a.kills || b.damage - a.damage);
  const totalKills = sorted.reduce((s, r) => s + r.kills, 0);
  const totalDmg = sorted.reduce((s, r) => s + r.damage, 0);

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#f0cf7b">Lifetime Class Prestige · ${totalKills} Kills · ${totalDmg.toLocaleString()} Damage</p>
        <h2 id="lg-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">Hall of Legends</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">Every kill advances a class toward Prestige Ranks I–V, granting permanent +2 Max HP per rank across all modes.</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>

    <div class="lg-grid">
      ${sorted.map((r) => `
        <article class="lg-tile${r.prestige.rank > 0 ? ' ranked' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong style="font-family:var(--display,Cinzel,serif);font-size:13.5px;color:#f6e7c1">${esc(r.cls)}</strong>
            <span style="font-size:10.5px;color:#f0cf7b;font-weight:600">${esc(r.prestige.label)}</span>
          </div>
          <div class="lg-bar"><span style="width:${r.prestige.pct}%"></span></div>
          <div style="display:flex;justify-content:space-between;font-size:11px;color:rgba(235,224,200,0.75)">
            <span>${r.kills} kills · ${r.wins}W</span>
            <span>${r.prestige.hpBonus > 0 ? `+${r.prestige.hpBonus} HP` : `${r.kills}/${r.prestige.nextKills}`}</span>
          </div>
        </article>
      `).join('')}
    </div>
  `;

  p.open(opener);
}
