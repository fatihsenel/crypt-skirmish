// The Runeforge modal UI (lazy-loaded by src/main.js).
// Forge elemental runes with Runeshards and socket 1 rune onto each hero slot (F, W, R, C).

import '../styles/runeforge.css';
import { Overlay } from './overlay.js';
import { RUNE_LIST, RUNES, loadRuneforge, forgeRune, socketRune } from '../game/runeforge.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const SLOTS = [
  { id: 'F', label: 'Vanguard' },
  { id: 'W', label: 'Arcanist' },
  { id: 'R', label: 'Skirmisher' },
  { id: 'C', label: 'Support' },
];

let panel = null;
let el = null;
let activeSlot = 'F';

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'runeforge';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'rf-head');
  el.innerHTML = '<div class="overlay-card rf-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

function render(state) {
  const card = el.querySelector('.rf-card');
  const equipped = state.sockets[activeSlot];
  card.innerHTML = `
    <header class="rf-head">
      <div>
        <p class="rf-kicker">Elemental Weapon &amp; Armor Socketing</p>
        <h2 id="rf-head">The Runeforge</h2>
        <p class="rf-sub">Earn Runeshards from cleared rooms, Gauntlet runs, Champion Trials &amp; Spire floors.</p>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <span class="rf-shards">◆ ${state.shards} Runeshards</span>
        <button type="button" class="close-x" data-close aria-label="Close">✕</button>
      </div>
    </header>

    <div class="rf-slots" role="tablist">
      ${SLOTS.map((s) => {
        const eq = state.sockets[s.id] ? RUNES[state.sockets[s.id]] : null;
        return `<button type="button" class="rf-slot${s.id === activeSlot ? ' active' : ''}" data-slot="${s.id}" role="tab" aria-selected="${s.id === activeSlot}">
          <span class="rf-slot-name">${s.label}</span>
          <span class="rf-slot-rune">${eq ? `${eq.icon} ${esc(eq.name)}` : 'Empty socket'}</span>
        </button>`;
      }).join('')}
    </div>

    <div class="rf-grid">
      ${RUNE_LIST.map((r) => {
        const owned = state.unlocked.includes(r.id);
        const isEq = equipped === r.id;
        return `<article class="rf-rune${isEq ? ' socketed' : ''}">
          <div class="rf-rune-top">
            <span class="rf-rune-title">${r.icon} ${esc(r.name)}</span>
            ${isEq ? '<span class="rf-badge">✓ Socketed</span>' : owned ? '<span style="font-size:11px;opacity:0.65">Forged</span>' : `<span style="font-size:11px;color:#60c8ff">◆ ${r.cost}</span>`}
          </div>
          <p class="rf-rune-desc">${esc(r.desc)}</p>
          <div class="rf-rune-actions">
            ${!owned
              ? `<button type="button" class="rf-btn forge" data-forge="${r.id}"${state.shards < r.cost ? ' disabled' : ''}>Forge (${r.cost} ◆)</button>`
              : isEq
                ? `<button type="button" class="rf-btn" data-unsocket="${r.id}">Remove</button>`
                : `<button type="button" class="rf-btn" data-socket="${r.id}">Socket on ${SLOTS.find((s) => s.id === activeSlot)?.label}</button>`}
          </div>
        </article>`;
      }).join('')}
    </div>
  `;

  card.querySelectorAll('[data-slot]').forEach((b) => b.addEventListener('click', () => {
    activeSlot = b.dataset.slot;
    render(loadRuneforge());
  }));
  card.querySelectorAll('[data-forge]').forEach((b) => b.addEventListener('click', () => {
    const res = forgeRune(loadRuneforge(), b.dataset.forge);
    if (res.ok) render(res.state);
  }));
  card.querySelectorAll('[data-socket]').forEach((b) => b.addEventListener('click', () => {
    render(socketRune(loadRuneforge(), activeSlot, b.dataset.socket));
  }));
  card.querySelectorAll('[data-unsocket]').forEach((b) => b.addEventListener('click', () => {
    render(socketRune(loadRuneforge(), activeSlot, null));
  }));
}

export function openRuneforge({ opener = null } = {}) {
  const p = ensurePanel();
  render(loadRuneforge());
  p.open(opener);
}
