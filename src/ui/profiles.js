// Warband Build Profiles & Shareable Build Codes modal (lazy-loaded by src/main.js).

import '../styles/profiles.css';
import { Overlay } from './overlay.js';
import {
  captureCurrentBuild, applyBuildSnapshot, encodeBuildCode, decodeBuildCode,
  loadProfiles, saveProfile, deleteProfile,
} from '../game/profiles.js';
import { COMPANIONS } from '../game/companions.js';
import { RUNES } from '../game/runeforge.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const SLOT_META = [
  { id: 'F', label: 'Vanguard' },
  { id: 'W', label: 'Arcanist' },
  { id: 'R', label: 'Skirmisher' },
  { id: 'C', label: 'Support' },
];

let panel = null;
let el = null;
let notice = '';

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'profiles';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'pr-head');
  el.innerHTML = '<div class="overlay-card pr-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

function render() {
  const card = el.querySelector('.pr-card');
  const list = loadProfiles();
  const cur = captureCurrentBuild();
  const code = encodeBuildCode(cur);
  const curComp = cur.companion ? COMPANIONS[cur.companion] : null;

  card.innerHTML = `
    <header class="pr-head">
      <div>
        <p class="pr-kicker">Warband Armory · 1-Click Loadout Swapper</p>
        <h2 id="pr-head">Warband Build Profiles</h2>
        <p class="pr-sub">Snapshot your Talent Trees, Runeforge sockets, and 3D Companion into named presets or shareable Build Codes.</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>

    ${notice ? `<div class="pr-notice">${esc(notice)}</div>` : ''}

    <section class="pr-active-strip">
      <div class="pr-sec-label">
        <span>Active Warband Loadout</span>
        <span style="opacity:0.75;font-weight:500">${Object.values(cur.runes ?? {}).filter(Boolean).length}/4 Runes Socketed</span>
      </div>
      <div class="pr-loadout-pills">
        ${SLOT_META.map((s) => {
          const r = cur.runes?.[s.id] ? RUNES[cur.runes[s.id]] : null;
          return `<div class="pr-pill">
            <span class="pr-pill-role">${s.label}</span>
            <span class="pr-pill-val">${r ? `${r.icon} ${esc(r.name)}` : '— Empty'}</span>
          </div>`;
        }).join('')}
        <div class="pr-pill comp">
          <span class="pr-pill-role">Companion</span>
          <span class="pr-pill-val">${curComp ? `${curComp.icon} ${esc(curComp.name)}` : '— None'}</span>
        </div>
      </div>
      <div class="pr-row">
        <input type="text" class="pr-input" id="pr-name" placeholder="Name this build (e.g. Stormburst Cleave)..." maxlength="24" />
        <button type="button" class="pr-btn" id="pr-save">✦ Save Current Build</button>
      </div>
    </section>

    <section style="display:flex;flex-direction:column;gap:8px">
      <div class="pr-sec-label">
        <span>Saved Warband Presets</span>
        <span style="opacity:0.75;font-weight:500">${list.length} / 8 Slots</span>
      </div>
      <div class="pr-grid">
        ${list.length ? list.map((p) => {
          const comp = p.snap?.companion ? COMPANIONS[p.snap.companion] : null;
          const runeChips = SLOT_META
            .map((s) => (p.snap?.runes?.[s.id] ? RUNES[p.snap.runes[s.id]] : null))
            .filter(Boolean)
            .map((r) => `<span class="pr-chip">${r.icon} ${esc(r.name)}</span>`)
            .join('');
          return `<article class="pr-item">
            <div class="pr-item-top">
              <strong class="pr-item-name">${esc(p.name)}</strong>
              <span style="font-size:10.5px;color:#f0cf7b;opacity:0.8">Preset</span>
            </div>
            <div class="pr-chips">
              ${runeChips || '<span class="pr-chip">No runes socketed</span>'}
              ${comp ? `<span class="pr-chip comp">${comp.icon} ${esc(comp.name)}</span>` : ''}
            </div>
            <div class="pr-item-actions">
              <button type="button" class="pr-btn" data-apply="${esc(p.name)}">Equip Build</button>
              <button type="button" class="pr-btn ghost" data-share="${esc(p.name)}">Copy Code</button>
              <button type="button" class="pr-btn danger" data-del="${esc(p.name)}" style="margin-left:auto">Delete</button>
            </div>
          </article>`;
        }).join('') : '<div class="pr-empty">No saved Warband presets yet — enter a name above and click <b>Save Current Build</b>.</div>'}
      </div>
    </section>

    <section class="pr-vault">
      <div class="pr-sec-label" style="color:#60c8ff">
        <span>Shareable Build Code Vault</span>
        <span style="opacity:0.75;font-weight:500">Paste any BUILD-… code to import</span>
      </div>
      <div class="pr-row">
        <input type="text" class="pr-input code" id="pr-code" value="${esc(code)}" aria-label="Shareable Build Code" />
        <button type="button" class="pr-btn ghost" id="pr-copy">Copy</button>
        <button type="button" class="pr-btn arcane" id="pr-import">Import Code</button>
      </div>
    </section>
  `;

  card.querySelector('#pr-save').addEventListener('click', () => {
    const name = card.querySelector('#pr-name').value.trim() || `Warband #${list.length + 1}`;
    saveProfile(name);
    notice = `✓ Saved Warband preset "${name}".`;
    render();
  });
  card.querySelector('#pr-copy').addEventListener('click', () => {
    const val = card.querySelector('#pr-code').value;
    navigator.clipboard?.writeText(val).catch(() => {});
    notice = '✓ Copied active Build Code to clipboard!';
    render();
  });
  card.querySelector('#pr-import').addEventListener('click', () => {
    const snap = decodeBuildCode(card.querySelector('#pr-code').value);
    if (!snap) {
      notice = '⚠ Invalid BUILD-... code format.';
    } else {
      applyBuildSnapshot(snap);
      notice = '✓ Imported & applied Warband Build Code!';
    }
    render();
  });
  card.querySelectorAll('[data-apply]').forEach((b) => b.addEventListener('click', () => {
    const p = loadProfiles().find((x) => x.name === b.dataset.apply);
    if (p) {
      applyBuildSnapshot(p.snap);
      notice = `✓ Equipped Warband preset "${p.name}".`;
      render();
    }
  }));
  card.querySelectorAll('[data-share]').forEach((b) => b.addEventListener('click', () => {
    const p = loadProfiles().find((x) => x.name === b.dataset.share);
    if (p) {
      const c = encodeBuildCode(p.snap);
      navigator.clipboard?.writeText(c).catch(() => {});
      notice = `✓ Copied Build Code for "${p.name}"!`;
      render();
    }
  }));
  card.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
    deleteProfile(b.dataset.del);
    notice = `Removed preset "${b.dataset.del}".`;
    render();
  }));
}

export function openProfilesModal({ opener = null } = {}) {
  const p = ensurePanel();
  notice = '';
  render();
  p.open(opener);
}
