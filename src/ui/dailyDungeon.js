// Daily Shared 3-Room Dungeon + Wordle-Style Result Card modal (lazy-loaded by src/main.js).

import '../styles/dailyDungeon.css';
import { Overlay } from './overlay.js';
import {
  dailyDungeonPlan,
  loadDailyDungeonHistory,
  formatDailyShareCard,
} from '../game/dailyDungeon.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;
let onStartFn = null;
let displayRun = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'daily-dungeon';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'dd-head');
  el.innerHTML = '<div class="overlay-card dd-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

function render() {
  const card = el.querySelector('.dd-card');
  const plan = dailyDungeonPlan();
  const hist = loadDailyDungeonHistory();
  const best = hist.bestByDate[plan.dateKey];
  const cardSource = displayRun ?? best ?? {
    dateKey: plan.dateKey,
    mutators: plan.mutators,
    roomsCleared: 0,
    totalRooms: 3,
    totalRounds: 0,
    hpPct: 100,
    score: 0,
    overkills: 0,
    assists: 0,
    wallBreaks: 0,
    failed: false,
  };
  const shareText = formatDailyShareCard(cardSource);

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#34d399">Shared Seed #${plan.seed} · Streak ${hist.streak} 🔥</p>
        <h2 id="dd-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">Daily 3-Room Crypt</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">${plan.dateKey} · Level ${plan.partyLevel} party · Same 3 rooms, dice &amp; 2 mutators for everyone today.</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>
    <div class="dd-rooms">
      ${plan.rooms.map((r) => `<div class="dd-room"><small>Room ${r.tier}</small><b>${esc(r.name)}</b></div>`).join('')}
    </div>
    <div class="dd-mutators">
      ${plan.mutators.map((m) => `<div class="dd-mut"><b>${m.icon} ${esc(m.name)}</b><small>${esc(m.desc)}</small></div>`).join('')}
    </div>
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:12px">
        <span style="color:#f6e09a;font-weight:600">${displayRun ? 'Run Summary Card' : best ? `Today’s Best: ${best.score} pts` : 'Shareable Result Card Preview'}</span>
        <button type="button" class="quiet" id="dd-copy">📋 Copy Result Card</button>
      </div>
      <pre class="dd-share">${esc(shareText)}</pre>
    </div>
    <footer class="dd-foot">
      <button type="button" class="quiet" data-close>Close</button>
      <button type="button" class="primary" id="dd-start">⚔ Start 3-Room Daily Crypt</button>
    </footer>
  `;

  card.querySelector('#dd-copy')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    try {
      await navigator.clipboard.writeText(shareText);
      btn.textContent = '✓ Copied!';
    } catch {
      btn.textContent = 'Copy manually';
    }
    setTimeout(() => { btn.textContent = '📋 Copy Result Card'; }, 1800);
  });

  card.querySelector('#dd-start')?.addEventListener('click', () => {
    panel.close();
    onStartFn?.(plan);
  });
}

export function openDailyDungeonModal({ opener = null, onStart = null, runResult = null } = {}) {
  if (onStart) onStartFn = onStart;
  displayRun = runResult;
  ensurePanel();
  render();
  panel.open(opener);
}
