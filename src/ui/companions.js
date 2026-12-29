// 3D Crypt Companions ("Party Menagerie") modal (lazy-loaded by src/main.js).

import '../styles/companions.css';
import { Overlay } from './overlay.js';
import { COMPANION_LIST, loadCompanions, unlockCompanion, equipCompanion } from '../game/companions.js';
import { loadRuneforge, saveRuneforge } from '../game/runeforge.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'companions';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'cp-head');
  el.innerHTML = '<div class="overlay-card cp-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

function render() {
  const card = el.querySelector('.cp-card');
  const st = loadCompanions();
  const rf = loadRuneforge();

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#ff8a3d">Floating 3D Party Familiars</p>
        <h2 id="cp-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">Crypt Menagerie</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">Equip 1 floating 3D companion to hover beside your party and fire an automatic tactical assist every round.</p>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <span style="padding:5px 11px;border-radius:999px;background:rgba(56,189,248,0.14);border:1px solid rgba(96,200,255,0.45);color:#cceeff;font-size:12px;font-weight:600">◆ ${rf.shards} Shards</span>
        <button type="button" class="close-x" data-close aria-label="Close">✕</button>
      </div>
    </header>

    <div class="cp-grid">
      ${COMPANION_LIST.map((c) => {
        const owned = st.unlocked.includes(c.id);
        const isEq = st.active === c.id;
        return `<article class="cp-item${isEq ? ' active' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h3>${c.icon} ${esc(c.name)}</h3>
            <span style="font-size:11px;color:${isEq ? '#f0cf7b' : '#60c8ff'};font-weight:600">${isEq ? '✓ Active' : owned ? 'Unlocked' : `◆ ${c.cost}`}</span>
          </div>
          <p><b style="color:${c.hex}">Aura:</b> ${esc(c.aura)}</p>
          <p><b>Round Assist:</b> ${esc(c.assist)}</p>
          ${!owned
            ? `<button type="button" class="cp-btn" data-unlock="${c.id}"${rf.shards < c.cost ? ' disabled' : ''}>Adopt (${c.cost} ◆)</button>`
            : isEq
              ? `<button type="button" class="cp-btn" data-equip="none">Dismiss</button>`
              : `<button type="button" class="cp-btn" data-equip="${c.id}">Summon Companion</button>`}
        </article>`;
      }).join('')}
    </div>
  `;

  card.querySelectorAll('[data-unlock]').forEach((b) => b.addEventListener('click', () => {
    const curRf = loadRuneforge();
    const res = unlockCompanion(b.dataset.unlock, curRf.shards);
    if (res.ok) {
      curRf.shards -= res.cost;
      saveRuneforge(curRf);
      render();
    }
  }));
  card.querySelectorAll('[data-equip]').forEach((b) => b.addEventListener('click', () => {
    equipCompanion(b.dataset.equip === 'none' ? null : b.dataset.equip);
    render();
  }));
}

export function openCompanionsModal({ opener = null } = {}) {
  const p = ensurePanel();
  render();
  p.open(opener);
}
