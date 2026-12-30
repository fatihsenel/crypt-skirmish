// Crypt Nemesis System Dossier modal (lazy-loaded by src/main.js).

import '../styles/nemesis.css';
import { Overlay } from './overlay.js';
import {
  NEMESIS_TRAITS,
  loadNemesisState,
  toggleNemesisHunt,
  dismissNemesis,
  spawnNemesisRival,
} from '../game/nemesis.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'nemesis-modal';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'nem-head');
  el.innerHTML = '<div class="overlay-card nem-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

function render() {
  const card = el.querySelector('.nem-card');
  const st = loadNemesisState();

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#f87171">Persistent Rivals · Vengeance Bounties</p>
        <h2 id="nem-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">☠ Crypt Nemesis Dossier</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">Monsters that down a hero earn a title and trophy trait, stalking future rooms for a massive bounty (+75g, +35 Shards, +250 XP).</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>
    <div class="nem-bar">
      <label style="display:inline-flex;align-items:center;gap:8px;font-size:13px;cursor:pointer">
        <input type="checkbox" id="nem-hunt" ${st.huntEnabled ? 'checked' : ''} />
        Allow Nemesis ambushes in new battles
      </label>
      <button type="button" class="quiet" id="nem-spawn">+ Summon Rival</button>
    </div>
    <div>
      <h3 class="sub" style="margin:0 0 8px">Active Rivals (${st.active.length})</h3>
      ${st.active.length ? `<div class="nem-list">${st.active.map((n) => {
        const trait = NEMESIS_TRAITS[n.traitId];
        return `<div class="nem-row">
          <div>
            <h3>☠ ${esc(n.fullName)}</h3>
            <div class="nem-meta">${esc(n.baseCls)} · Grudges: ${n.grudges ?? 1}${n.slainHero ? ` · Downed ${esc(n.slainHero)}` : ''}</div>
            <div class="nem-bounty">${trait ? `${trait.icon} ${esc(trait.name)}: ${esc(trait.desc)}` : ''}</div>
          </div>
          <button type="button" class="quiet" data-dismiss="${esc(n.id)}">Dismiss</button>
        </div>`;
      }).join('')}</div>` : '<p style="margin:0;font-size:13px;color:var(--muted)">No active rivals yet. Downed heroes forge new Nemeses automatically — or click <b>Summon Rival</b> to challenge one now.</p>'}
    </div>
    ${st.slain.length ? `<div>
      <h3 class="sub" style="margin:0 0 8px">Hall of Vengeance (${st.slain.length})</h3>
      <div class="nem-list">${st.slain.slice(0, 6).map((n) => `
        <div class="nem-row slain">
          <div>
            <h3>✦ ${esc(n.fullName)}</h3>
            <div class="nem-meta">Avenged · ${esc(n.baseCls)} (${n.grudges ?? 1} grudge${(n.grudges ?? 1) === 1 ? '' : 's'})</div>
          </div>
          <span class="ce-tag">Claimed</span>
        </div>`).join('')}</div>
    </div>` : ''}
  `;

  card.querySelector('#nem-hunt')?.addEventListener('change', (ev) => {
    toggleNemesisHunt(ev.target.checked);
  });
  card.querySelector('#nem-spawn')?.addEventListener('click', () => {
    spawnNemesisRival(Date.now());
    render();
  });
  for (const btn of card.querySelectorAll('[data-dismiss]')) {
    btn.addEventListener('click', () => {
      dismissNemesis(btn.dataset.dismiss);
      render();
    });
  }
}

export function openNemesisModal({ opener = null } = {}) {
  ensurePanel();
  render();
  panel.open(opener);
}
