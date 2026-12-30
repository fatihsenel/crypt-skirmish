// Co-op & Solo Tactical Ping Wheel, 3D Planning Arrows & Hero Emote Quick-Chat (lazy-loaded).

import '../styles/pingWheel.css';
import { Overlay } from './overlay.js';

export const PING_ACTIONS = [
  { kind: 'focus', icon: '🎯', title: 'Focus Target', desc: 'Draw red attack arrow & beacon' },
  { kind: 'push',  icon: '💨', title: 'Push / Shove', desc: 'Signal knockback or wall-break' },
  { kind: 'heal',  icon: '💚', title: 'Heal / Rally', desc: 'Request healing or regrouping' },
  { kind: 'warn',  icon: '⚠',  title: 'Watch Out!',   desc: 'Mark trap, hazard, or flank' },
];

export const EMOTE_ACTIONS = [
  { id: 'charge', icon: '⚔', text: 'Charge!' },
  { id: 'hold',   icon: '🛡', text: 'Hold the line!' },
  { id: 'combo',  icon: '🔥', text: 'Combo ready!' },
  { id: 'nice',   icon: '🙌', text: 'Nice shot!' },
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'ping-wheel';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'pw-head');
  el.innerHTML = '<div class="overlay-card pw-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

export function openPingWheel({ opener = null, target = null, heroName = 'Hero', coop = false, onPing = null, onEmote = null } = {}) {
  ensurePanel();
  const card = el.querySelector('.pw-card');
  const loc = target ? `Tile (${target.x}, ${target.z})` : 'Active Tile';
  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
      <div>
        <p style="margin:0 0 2px;font-size:10.5px;letter-spacing:0.13em;text-transform:uppercase;color:#60c8ff">${coop ? 'Synced Co-op Signal' : 'Tactical Planning Signal'} · ${esc(loc)}</p>
        <h2 id="pw-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:21px;color:#f0cf7b">📡 Tactical Ping & Emotes</h2>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>
    <div class="pw-section">3D Tactical Arrow & Beacon</div>
    <div class="pw-grid">
      ${PING_ACTIONS.map((a) => `
        <button type="button" class="pw-btn" data-ping="${a.kind}">
          <span class="pw-ico">${a.icon}</span>
          <span>${esc(a.title)}<small>${esc(a.desc)}</small></span>
        </button>`).join('')}
    </div>
    <div class="pw-section">Hero Emote Bubble (${esc(heroName)})</div>
    <div class="pw-grid">
      ${EMOTE_ACTIONS.map((e) => `
        <button type="button" class="pw-btn" data-emote="${esc(e.text)}">
          <span class="pw-ico">${e.icon}</span>
          <span>"${esc(e.text)}"</span>
        </button>`).join('')}
    </div>
  `;

  for (const btn of card.querySelectorAll('[data-ping]')) {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.ping;
      panel.close();
      onPing?.(kind);
    });
  }
  for (const btn of card.querySelectorAll('[data-emote]')) {
    btn.addEventListener('click', () => {
      const text = btn.dataset.emote;
      panel.close();
      onEmote?.(text);
    });
  }

  panel.open(opener);
}
