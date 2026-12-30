// Item 6: FFXII-Style Tactical Gambits Editor Modal (lazy-loaded).

import '../styles/gambits.css';
import { Overlay } from './overlay.js';
import {
  GAMBIT_RULES,
  GAMBIT_PRESETS,
  defaultGambits,
  loadGambits,
  saveGambits,
} from '../game/gambits.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const HERO_TABS = [
  { slot: 'F', name: 'Brannoc', role: 'Frontline' },
  { slot: 'W', name: 'Ilsa',    role: 'Arcane' },
  { slot: 'R', name: 'Wren',    role: 'Skirmisher' },
  { slot: 'C', name: 'Maela',   role: 'Support' },
];

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'gambits-modal';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'gambits-head');
  el.innerHTML = '<div class="overlay-card gambits-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

export function openGambitsModal({ opener = null, onSaved = null } = {}) {
  const p = ensurePanel();
  const card = el.querySelector('.gambits-card');
  let state = loadGambits();
  let activeSlot = 'F';
  let statusNote = 'Auto-saved · Click 🤖 Auto-Turn in battle to run your Gambits';

  function commit(note) {
    state = saveGambits(state);
    statusNote = note;
    onSaved?.(state);
    render();
  }

  function render() {
    const list = state[activeSlot] ?? [];
    card.innerHTML = `
      <header class="gambits-head">
        <div>
          <p class="gambits-kicker">FFXII-Style Priority AI · Smart Auto-Turn</p>
          <h2 id="gambits-head" class="gambits-title">⚙ Tactical Gambits</h2>
          <p class="gambits-sub">Rules evaluate top-to-bottom whenever you press <b>🤖 Auto-Turn</b> in combat. Toggle rules ON/OFF or reorder priorities per hero.</p>
        </div>
        <button type="button" class="close-x" data-close aria-label="Close">✕</button>
      </header>

      <div class="gambits-toolbar">
        <div class="gambits-tabs" role="tablist">
          ${HERO_TABS.map((h) => {
            const onCount = (state[h.slot] ?? []).filter((r) => r.on).length;
            return `
              <button type="button" role="tab" class="gambit-tab ${activeSlot === h.slot ? 'active' : ''}" aria-selected="${activeSlot === h.slot}" data-slot="${h.slot}">
                ${esc(h.name)} <small>${onCount} ON</small>
              </button>
            `;
          }).join('')}
        </div>
        <div class="gambits-presets">
          <span style="font-size:11px;color:rgba(235,224,200,0.65);text-transform:uppercase;letter-spacing:0.08em">Preset:</span>
          ${Object.entries(GAMBIT_PRESETS).map(([id, pr]) => `
            <button type="button" class="gambit-preset-btn" data-preset="${id}">${esc(pr.name)}</button>
          `).join('')}
        </div>
      </div>

      <div class="gambits-list">
        ${list.map((item, idx) => {
          const r = GAMBIT_RULES[item.id];
          if (!r) return '';
          return `
            <div class="gambit-row ${item.on ? 'on' : 'off'}" data-rule="${item.id}">
              <span class="gambit-idx">#${idx + 1}</span>
              <button type="button" class="gambit-toggle ${item.on ? 'on' : ''}" data-toggle="${idx}" aria-pressed="${item.on}">${item.on ? 'ON' : 'OFF'}</button>
              <div class="gambit-logic">
                <span class="gambit-cond">${r.icon} IF: ${esc(r.condition)}</span>
                <span class="gambit-arrow" aria-hidden="true">→</span>
                <span class="gambit-act">${esc(r.action)}</span>
              </div>
              <div class="gambit-move">
                <button type="button" data-move="${idx}:-1" aria-label="Move priority up" ${idx === 0 ? 'disabled' : ''}>▲</button>
                <button type="button" data-move="${idx}:1" aria-label="Move priority down" ${idx === list.length - 1 ? 'disabled' : ''}>▼</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <footer class="gambits-foot">
        <span>${esc(statusNote)}</span>
        <span style="color:#60c8ff;font-weight:600">Hero: ${esc(HERO_TABS.find((h) => h.slot === activeSlot)?.name)} (${esc(HERO_TABS.find((h) => h.slot === activeSlot)?.role)})</span>
      </footer>
    `;

    card.querySelectorAll('[data-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSlot = btn.dataset.slot;
        render();
      });
    });

    card.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.preset;
        state = defaultGambits(id);
        commit(`Applied preset: ${GAMBIT_PRESETS[id]?.name ?? id}`);
      });
    });

    card.querySelectorAll('[data-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.toggle);
        const row = state[activeSlot]?.[idx];
        if (!row) return;
        row.on = !row.on;
        commit(`${GAMBIT_RULES[row.id]?.action} turned ${row.on ? 'ON' : 'OFF'}`);
      });
    });

    card.querySelectorAll('[data-move]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [iStr, dStr] = btn.dataset.move.split(':');
        const idx = Number(iStr);
        const dir = Number(dStr);
        const arr = state[activeSlot];
        const next = idx + dir;
        if (!arr || next < 0 || next >= arr.length) return;
        [arr[idx], arr[next]] = [arr[next], arr[idx]];
        commit(`Updated priority order for ${HERO_TABS.find((h) => h.slot === activeSlot)?.name}`);
      });
    });
  }

  render();
  p.open(opener);
}
