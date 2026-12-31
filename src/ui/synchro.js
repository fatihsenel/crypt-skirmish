// Party Momentum HUD pill & 2-Hero Synchro Burst modal (lazy-loaded by src/main.js).

import '../styles/synchro.css';
import { Overlay } from './overlay.js';
import { SYNCHRO_LIST } from '../game/synchro.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let hudBtn = null;
let hudObserver = null;
let panel = null;
let el = null;

function positionMomentumHud() {
  if (!hudBtn || hudBtn.hidden) return;
  const bar = document.getElementById('actionbar');
  const rect = bar?.getBoundingClientRect();
  if (rect && rect.height > 0) {
    hudBtn.style.bottom = `${Math.max(12, Math.round(window.innerHeight - rect.top + 8))}px`;
  }
}

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'synchro';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'syn-head');
  el.innerHTML = '<div class="overlay-card syn-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

/** Update or hide the live Party Momentum bar HUD pill during combat. */
export function updateMomentumHud(game, { onClick } = {}) {
  if (typeof document === 'undefined') return;
  if (!game || game.over || game.rules < 19) {
    if (hudBtn) hudBtn.hidden = true;
    return;
  }
  if (!hudBtn) {
    hudBtn = document.createElement('button');
    hudBtn.id = 'synchro-hud';
    hudBtn.type = 'button';
    document.getElementById('app').append(hudBtn); // in #app, so the cards open over it
    window.addEventListener('resize', positionMomentumHud, { passive: true });
    const bar = document.getElementById('actionbar');
    if (bar && typeof ResizeObserver !== 'undefined') {
      hudObserver = new ResizeObserver(positionMomentumHud);
      hudObserver.observe(bar);
    }
  }
  const pct = Math.max(0, Math.min(100, game.momentum ?? 0));
  const ready = pct >= 100;
  hudBtn.hidden = false;
  hudBtn.classList.toggle('ready', ready);
  hudBtn.onclick = () => onClick?.(hudBtn);
  hudBtn.setAttribute('aria-label', ready ? 'Synchro ready' : `Party Momentum ${pct}%`); // a phone hides the word
  hudBtn.innerHTML = `
    <span style="font-weight:700;color:${ready ? '#f0cf7b' : '#cceeff'}">⚡<span class="syn-word"> ${ready ? 'SYNCHRO READY' : 'Momentum'}</span></span>
    <span class="syn-bar"><span class="syn-fill" style="width:${pct}%"></span></span>
    <span style="font-variant-numeric:tabular-nums;font-weight:600">${pct}%</span>
  `;
  requestAnimationFrame(positionMomentumHud);
}

/** Open the 2-Hero Synchro Burst chooser modal. */
export function openSynchroModal(game, { opener = null, onUnleash } = {}) {
  const p = ensurePanel();
  const card = el.querySelector('.syn-card');
  const pct = Math.max(0, Math.min(100, game?.momentum ?? 0));
  const ready = pct >= 100 && game?.current?.team === 'heroes' && !game?.over;

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#c084fc">2-Hero Combo Ultimates · Momentum ${pct}%</p>
        <h2 id="syn-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">Synchro Bursts</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">Charge Momentum with kills (+20%), crits (+15%), combos (+25%), and shrines (+20%). At 100%, unleash a free party ultimate.</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>
    <div class="syn-grid">
      ${SYNCHRO_LIST.map((s) => `
        <button type="button" class="syn-opt" data-synchro="${s.id}"${ready ? '' : ' disabled'}>
          <span class="syn-opt-sub">${esc(s.subtitle)}</span>
          <h3>${s.icon} ${esc(s.name)}</h3>
          <p>${esc(s.desc)}</p>
        </button>
      `).join('')}
    </div>
  `;

  card.querySelectorAll('[data-synchro]').forEach((b) => b.addEventListener('click', () => {
    p.close();
    onUnleash?.(b.dataset.synchro);
  }));
  p.open(opener);
}
