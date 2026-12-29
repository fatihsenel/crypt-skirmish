// Mythic Raid Encounters modal (lazy-loaded by src/main.js).

import '../styles/raids.css';
import { Overlay } from './overlay.js';
import { MYTHIC_RAIDS, loadClearedRaids } from '../game/raids.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'raids';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'rd-head');
  el.innerHTML = '<div class="overlay-card rd-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

export function openRaidsModal({ opener = null, onEnter } = {}) {
  const p = ensurePanel();
  const card = el.querySelector('.rd-card');
  const cleared = loadClearedRaids();

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#34d399">Endgame Multi-Boss Trials · ${cleared.length}/${MYTHIC_RAIDS.length} Cleared</p>
        <h2 id="rd-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">Mythic Raid Encounters</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">Shatter glowing emerald Phylactery Pillars to break the bosses' 50% damage ward and trigger 3d6 arcane backlash.</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>

    <div class="rd-list">
      ${MYTHIC_RAIDS.map((r) => {
        const done = cleared.includes(r.id);
        return `<article class="rd-item">
          <div>
            <div class="rd-kicker">${esc(r.kicker)} · +${r.rewardShards} ◆ Runeshards ${done ? `· ★ ${esc(r.badge)}` : ''}</div>
            <h3>${r.icon} ${esc(r.name)}</h3>
            <p>${esc(r.desc)}</p>
          </div>
          <button type="button" class="rd-btn" data-raid="${r.id}">${done ? 'Replay Raid →' : 'Enter Mythic Raid →'}</button>
        </article>`;
      }).join('')}
    </div>
  `;

  card.querySelectorAll('[data-raid]').forEach((b) => b.addEventListener('click', () => {
    const raid = MYTHIC_RAIDS.find((r) => r.id === b.dataset.raid);
    if (!raid) return;
    p.close();
    onEnter?.(raid);
  }));
  p.open(opener);
}
