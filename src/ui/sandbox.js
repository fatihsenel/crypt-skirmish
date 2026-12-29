// Custom Arena Sandbox modal (lazy-loaded by src/main.js).
// Pick any room, party level (3–8), difficulty, Boss Relics, and Cursed Pacts to test builds.

import '../styles/sandbox.css';
import { Overlay } from './overlay.js';
import { NODES, nodeName, DIFFICULTIES, HERO_CODES } from '../game/campaign.js';
import { PACTS, ALL_RELICS } from '../game/gauntlet.js';
import { CLASS_CHOICES, TEMPLATES } from '../game/units.js';
import { WEATHERS } from '../game/weather.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const PRESETS = [
  {
    id: 'elemental',
    label: '⚡ Elemental Lab',
    room: 'cistern',
    level: 5,
    difficulty: 'normal',
    classes: { F: 'P', W: 'W', R: 'M', C: 'D' },
    relics: ['horn', 'stormRod', 'tinderbox'],
    pacts: ['arcaneOverload', 'bloodPact'],
  },
  {
    id: 'dragon',
    label: '❄ Dragon Boss Test',
    room: 'hoard',
    level: 8,
    difficulty: 'hard',
    classes: { F: 'F', W: 'S', R: 'A', C: 'C' },
    relics: ['phylactery', 'scale', 'horn'],
    pacts: ['glassCannon'],
  },
  {
    id: 'chaos',
    label: '☠ Volatile Chaos',
    room: 'sanctum',
    level: 6,
    difficulty: 'normal',
    classes: { F: 'Z', W: 'K', R: 'R', C: 'B' },
    relics: ['thread', 'tinderbox'],
    pacts: ['volatileCorpses', 'staticAura', 'bloodlust'],
  },
];

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'sandbox';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'sb-head');
  el.innerHTML = '<form class="overlay-card sb-card"></form>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

export function openSandbox({ opener = null, onLaunch }) {
  const p = ensurePanel();
  const form = el.querySelector('form');
  const fightNodes = Object.entries(NODES)
    .filter(([, n]) => n.kind === 'fight')
    .map(([id, n]) => ({ id, name: nodeName(id), boss: !!n.boss }));

  form.innerHTML = `
    <header class="sb-head">
      <div class="sb-head-text">
        <p class="sb-kicker">Theorycraft War-Room</p>
        <h2 id="sb-head">Custom Arena Sandbox</h2>
        <p class="sb-sub">Configure any room, party level, relics, and Cursed Pacts to test builds and elemental combos.</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>

    <div class="sb-presets">
      <span class="sb-presets-label">Quick Presets</span>
      ${PRESETS.map((pr) => `<button type="button" class="sb-preset" data-preset="${pr.id}">${esc(pr.label)}</button>`).join('')}
      <button type="button" class="sb-preset" data-preset="clear">Reset All</button>
    </div>

    <div class="sb-controls">
      <div class="sb-group">
        <label class="sb-label" for="sb-room">Dungeon Room</label>
        <div class="sb-select-wrap">
          <select id="sb-room" name="room">
            ${fightNodes.map((n) => `<option value="${esc(n.id)}">${esc(n.name)}${n.boss ? ' ★ Boss' : ''}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="sb-group">
        <span class="sb-label">Party Level</span>
        <div class="sb-seg" role="radiogroup" aria-label="Party Level">
          ${[3, 4, 5, 6, 7, 8].map((lv) => `<label><input type="radio" name="level" value="${lv}"${lv === 5 ? ' checked' : ''} />${lv}</label>`).join('')}
        </div>
      </div>

      <div class="sb-group">
        <span class="sb-label">Difficulty</span>
        <div class="sb-seg" role="radiogroup" aria-label="Difficulty">
          ${Object.entries(DIFFICULTIES).map(([id, d]) => `<label><input type="radio" name="difficulty" value="${esc(id)}"${id === 'normal' ? ' checked' : ''} />${esc(d.name)}</label>`).join('')}
        </div>
      </div>

      <div class="sb-group">
        <label class="sb-label" for="sb-weather">Dynamic Weather</label>
        <div class="sb-select-wrap">
          <select id="sb-weather" name="weather">
            ${Object.values(WEATHERS).map((w) => `<option value="${esc(w.id)}">${w.icon} ${esc(w.name)}</option>`).join('')}
          </select>
        </div>
      </div>
    </div>

    <div>
      <div class="sb-section-head">
        <h3>Party Squad</h3>
        <span class="sb-count">4 heroes</span>
      </div>
      <div class="sb-squad">
        ${HERO_CODES.map((slot, idx) => `
          <label class="sb-group">
            <span class="sb-label">Slot ${idx + 1}</span>
            <div class="sb-select-wrap">
              <select name="cls_${slot}">
                ${(CLASS_CHOICES[slot] ?? [slot]).map((c) => `<option value="${esc(c)}"${c === slot ? ' selected' : ''}>${esc(TEMPLATES[c].cls)}</option>`).join('')}
              </select>
            </div>
          </label>
        `).join('')}
      </div>
    </div>

    <div>
      <div class="sb-section-head">
        <h3>Boss &amp; Elemental Relics</h3>
        <span class="sb-count" id="sb-relic-count">0 selected</span>
      </div>
      <div class="sb-grid">
        ${Object.entries(ALL_RELICS).map(([id, r]) => `
          <label class="sb-tile relic" title="${esc(r.desc)}">
            <input type="checkbox" name="relic" value="${esc(id)}" />
            <span class="sb-tile-top">
              <span class="sb-tile-name">${esc(r.name)}</span>
              <span class="sb-tile-check" aria-hidden="true">✓</span>
            </span>
            <span class="sb-tile-desc">${esc(r.desc.split('.')[0])}.</span>
          </label>
        `).join('')}
      </div>
    </div>

    <div>
      <div class="sb-section-head pacts">
        <h3>☠ Cursed Pacts</h3>
        <span class="sb-count" id="sb-pact-count">0 active</span>
      </div>
      <div class="sb-grid">
        ${Object.values(PACTS).map((pt) => `
          <label class="sb-tile pact" title="${esc(`${pt.boon} | Curse: ${pt.curse}`)}">
            <input type="checkbox" name="pact" value="${esc(pt.id)}" />
            <span class="sb-tile-top">
              <span class="sb-tile-name">${esc(pt.name)}</span>
              <span class="sb-tile-check" aria-hidden="true">☠</span>
            </span>
            <span class="sb-tile-desc">${esc(pt.boon)}</span>
          </label>
        `).join('')}
      </div>
    </div>

    <footer class="sb-foot">
      <span class="sb-summary" id="sb-summary">Ready: <b>The Crypt Door</b> · Lv 5 · Normal</span>
      <div class="sb-actions">
        <button type="button" class="quiet" data-close>Cancel</button>
        <button type="submit" class="primary">Launch Encounter →</button>
      </div>
    </footer>
  `;

  const syncCounts = () => {
    const fd = new FormData(form);
    const relics = fd.getAll('relic').length;
    const pacts = fd.getAll('pact').length;
    const roomSel = form.querySelector('#sb-room');
    const roomLabel = roomSel?.selectedOptions[0]?.textContent?.replace(' ★ Boss', '') ?? 'Room';
    const lv = fd.get('level') || '5';
    const diff = DIFFICULTIES[String(fd.get('difficulty') || 'normal')]?.name ?? 'Normal';
    form.querySelector('#sb-relic-count').textContent = `${relics} selected`;
    form.querySelector('#sb-pact-count').textContent = `${pacts} active`;
    form.querySelector('#sb-summary').innerHTML = `Ready: <b>${esc(roomLabel)}</b> · Lv ${esc(lv)} · ${esc(diff)}`
      + (relics ? ` · ${relics} relic${relics === 1 ? '' : 's'}` : '')
      + (pacts ? ` · ${pacts} pact${pacts === 1 ? '' : 's'}` : '');
  };

  form.onchange = syncCounts;
  form.onclick = (ev) => {
    const presetBtn = ev.target.closest('button[data-preset]');
    if (!presetBtn) return;
    const id = presetBtn.dataset.preset;
    const pr = PRESETS.find((x) => x.id === id);
    if (!pr) {
      for (const cb of form.querySelectorAll('input[type="checkbox"]')) cb.checked = false;
      form.querySelector('#sb-room').value = 'crypt';
      form.querySelector('input[name="level"][value="5"]').checked = true;
      form.querySelector('input[name="difficulty"][value="normal"]').checked = true;
      for (const slot of HERO_CODES) {
        const sel = form.querySelector(`select[name="cls_${slot}"]`);
        if (sel) sel.value = slot;
      }
    } else {
      form.querySelector('#sb-room').value = pr.room;
      const lvEl = form.querySelector(`input[name="level"][value="${pr.level}"]`);
      if (lvEl) lvEl.checked = true;
      const dfEl = form.querySelector(`input[name="difficulty"][value="${pr.difficulty}"]`);
      if (dfEl) dfEl.checked = true;
      for (const slot of HERO_CODES) {
        const sel = form.querySelector(`select[name="cls_${slot}"]`);
        if (sel) sel.value = pr.classes?.[slot] ?? slot;
      }
      for (const cb of form.querySelectorAll('input[name="relic"]')) cb.checked = pr.relics.includes(cb.value);
      for (const cb of form.querySelectorAll('input[name="pact"]')) cb.checked = pr.pacts.includes(cb.value);
    }
    syncCounts();
  };

  form.onsubmit = (ev) => {
    ev.preventDefault();
    const fd = new FormData(form);
    const classes = Object.fromEntries(HERO_CODES.map((slot) => [slot, String(fd.get(`cls_${slot}`) || slot)]));
    const config = {
      room: String(fd.get('room') || 'crypt'),
      level: Number(fd.get('level') || 5),
      difficulty: String(fd.get('difficulty') || 'normal'),
      weather: String(fd.get('weather') || 'none'),
      classes,
      relics: fd.getAll('relic').map(String),
      pacts: fd.getAll('pact').map(String),
    };
    p.close();
    onLaunch?.(config);
  };

  syncCounts();
  p.open(opener);
}
