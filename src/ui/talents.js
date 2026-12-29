// 3-Tier Hero Talent Trees modal (lazy-loaded by src/main.js — 0 bytes on title).
// Uses .overlay + .overlay-card + .close-x from src/styles/overlays.css.

import '../styles/talents.css';
import { Overlay } from './overlay.js';
import { HERO_CODES } from '../game/campaign.js';
import { TALENT_TREES, loadTalents, saveTalents } from '../game/talents.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const SLOT_SHORT = { F: 'Vanguard', W: 'Arcanist', R: 'Skirmisher', C: 'Support' };

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'talents';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'tl-head');
  el.innerHTML = '<div class="overlay-card tl-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

export function openTalents({ opener = null, onChange = null } = {}) {
  const p = ensurePanel();
  const card = el.querySelector('.tl-card');
  let slot = 'F';

  const render = () => {
    const cur = loadTalents();
    const tree = TALENT_TREES[slot];
    card.innerHTML = `
      <header class="camp-head">
        <div>
          <h2 id="tl-head">Hero Talent Trees</h2>
          <p class="muted" style="margin:3px 0 0;font-size:12.5px">${esc(tree.label)} · Active across Campaign, Gauntlet, Sandbox &amp; Trials</p>
        </div>
        <button type="button" class="close-x" data-close aria-label="Close">✕</button>
      </header>
      <div class="tl-tabs" role="tablist">
        ${HERO_CODES.map((c) => `<button type="button" role="tab" class="tl-tab${c === slot ? ' active' : ''}" data-slot="${c}" aria-selected="${c === slot}">${SLOT_SHORT[c]}</button>`).join('')}
      </div>
      <div class="tl-tiers">
        ${tree.tiers.map((tier, ti) => `
          <div class="tl-tier">
            <div class="tl-tier-head">
              <span>Tier ${ti + 1} · Unlocks at Level ${tier.level}</span>
              <span>Pick 1 of 2</span>
            </div>
            <div class="tl-pair">
              ${tier.choices.map((ch) => {
                const active = cur[slot]?.[ti] === ch.id;
                return `<button type="button" class="tl-opt${active ? ' active' : ''}" data-tier="${ti}" data-id="${ch.id}">
                  <div class="tl-opt-top">
                    <h4>${esc(ch.name)}</h4>
                    <span class="tl-check">${active ? '✓ Active' : 'Select'}</span>
                  </div>
                  <p>${esc(ch.desc)}</p>
                </button>`;
              }).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  };

  render();
  card.onclick = (ev) => {
    const tab = ev.target.closest('button[data-slot]');
    if (tab) {
      slot = tab.dataset.slot;
      render();
      return;
    }
    const opt = ev.target.closest('button[data-tier]');
    if (opt) {
      const cur = loadTalents();
      cur[slot][Number(opt.dataset.tier)] = opt.dataset.id;
      const saved = saveTalents(cur);
      render();
      onChange?.(saved);
    }
  };

  p.open(opener);
}
