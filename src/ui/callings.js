// Hero Multiclassing — Secondary Callings modal (lazy-loaded by src/main.js).

import '../styles/callings.css';
import { Overlay } from './overlay.js';
import { CALLINGS, CALLING_LIST, loadCallings, setHeroCalling } from '../game/callings.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const SLOTS = [
  { id: 'F', label: 'Fighter' },
  { id: 'W', label: 'Wizard' },
  { id: 'R', label: 'Rogue' },
  { id: 'C', label: 'Cleric' },
];

let panel = null;
let el = null;
let activeSlot = 'F';

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'callings-modal';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'cal-head');
  el.innerHTML = '<div class="overlay-card cal-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

function render() {
  const card = el.querySelector('.cal-card');
  const map = loadCallings();
  const cur = map[activeSlot];

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#60c8ff">Multiclassing · Saved in Warband Profiles</p>
        <h2 id="cal-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">Secondary Callings</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">Adopt a hybrid Calling per hero to unlock cross-class combat synergies in all new battles.</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>
    <div class="cal-tabs">
      ${SLOTS.map((s) => {
        const adopted = map[s.id] ? CALLINGS[map[s.id]] : null;
        return `<button type="button" class="cal-tab ${s.id === activeSlot ? 'active' : ''}" data-slot="${s.id}">
          ${s.label}
          <small>${adopted ? `${adopted.icon} ${esc(adopted.name)}` : 'None'}</small>
        </button>`;
      }).join('')}
    </div>
    <div class="cal-grid">
      ${CALLING_LIST.map((c) => {
        const equipped = cur === c.id;
        return `<article class="cal-item ${equipped ? 'equipped' : ''}">
          <div>
            <h3>${c.icon} ${esc(c.name)}</h3>
            <div class="cal-sub" style="color:${c.color}">${esc(c.title)}</div>
          </div>
          <p>${esc(c.desc)}</p>
          <div class="cal-perks">${c.perks.map((p) => `<span>✦ ${esc(p)}</span>`).join('')}</div>
          <button type="button" class="${equipped ? 'quiet' : 'primary'}" data-pick="${c.id}">
            ${equipped ? 'Remove Calling' : 'Adopt Calling'}
          </button>
        </article>`;
      }).join('')}
    </div>
  `;

  for (const btn of card.querySelectorAll('[data-slot]')) {
    btn.addEventListener('click', () => {
      activeSlot = btn.dataset.slot;
      render();
    });
  }
  for (const btn of card.querySelectorAll('[data-pick]')) {
    btn.addEventListener('click', () => {
      const id = btn.dataset.pick;
      setHeroCalling(activeSlot, cur === id ? null : id);
      render();
    });
  }
}

export function openCallingsModal({ opener = null } = {}) {
  ensurePanel();
  render();
  panel.open(opener);
}
