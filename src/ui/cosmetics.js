// Hero Cosmetics & Miniature Styling modal (lazy-loaded by src/main.js).
// Uses .overlay + .overlay-card.narrow + .close-x from src/styles/overlays.css.

import '../styles/cosmetics.css';
import { Overlay } from './overlay.js';
import {
  BASE_TRIMS, WEAPON_AURAS, CLOAK_PALETTES, cosmeticProgress, isUnlocked, loadCosmetics, saveCosmetics,
} from '../game/cosmetics.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'cosmetics';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'cos-head');
  el.innerHTML = '<div class="overlay-card narrow cos-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

export function openCosmetics({ opener = null, onChange = null } = {}) {
  const p = ensurePanel();
  const card = el.querySelector('.cos-card');
  const progress = cosmeticProgress();

  const render = () => {
    const cur = loadCosmetics();
    const renderGroup = (items, field) => Object.values(items).map((item) => {
      const ok = isUnlocked(item, progress);
      const active = cur[field] === item.id;
      return `<button type="button" class="cos-opt${active ? ' active' : ''}" data-field="${field}" data-id="${item.id}" ${ok ? '' : 'disabled'}>
        <span class="cos-row"><i class="cos-dot" style="background:${item.swatch}"></i>${esc(item.name)}</span>
        <span class="cos-lock">${ok ? (active ? 'Equipped' : 'Unlocked') : `🔒 ${esc(item.unlock)}`}</span>
      </button>`;
    }).join('');

    card.innerHTML = `
      <header class="camp-head">
        <h2 id="cos-head">Hero Style &amp; Miniatures</h2>
        <button type="button" class="close-x" data-close aria-label="Close">✕</button>
      </header>
      <p class="muted" style="margin:0;font-size:13px">Customize your party’s 3D tabletop base trims and weapon glints. Unlock more via achievements, Gauntlet runs, and wins.</p>
      <div>
        <h3>Miniature Base Trim</h3>
        <div class="cos-grid">${renderGroup(BASE_TRIMS, 'baseTrim')}</div>
      </div>
      <div>
        <h3>Weapon Enchantment Aura</h3>
        <div class="cos-grid">${renderGroup(WEAPON_AURAS, 'weaponAura')}</div>
      </div>
      <div>
        <h3>Party Cloak &amp; Banner Palette</h3>
        <div class="cos-grid">${renderGroup(CLOAK_PALETTES, 'cloakPalette')}</div>
      </div>
    `;
  };

  render();
  card.onclick = (ev) => {
    const btn = ev.target.closest('button[data-field]');
    if (!btn || btn.disabled) return;
    const cur = loadCosmetics();
    cur[btn.dataset.field] = btn.dataset.id;
    const saved = saveCosmetics(cur);
    render();
    onChange?.(saved);
  };

  p.open(opener);
}
