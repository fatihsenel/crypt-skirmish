// The Abyssal Spire modal UI (lazy-loaded by src/main.js).
// Endless vertical floor ascension with rotating weekly mutators, dynamic weather,
// milestone Boss Floors every 5th floor, and live Spire Leaderboard.

import '../styles/spire.css';
import { Overlay } from './overlay.js';
import { loadSpire, spireFloorPlan, fetchSpireBoard } from '../game/spire.js';
import { WEATHERS } from '../game/weather.js';
import { levelById } from '../game/maps.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'spire';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'sp-head');
  el.innerHTML = '<div class="overlay-card sp-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

export function openSpire({ opener = null, period = '2026-12-28', onAscend }) {
  const p = ensurePanel();
  const card = el.querySelector('.sp-card');
  const st = loadSpire();
  const plan = spireFloorPlan(st.currentFloor, period);
  const w = WEATHERS[plan.weather] ?? WEATHERS.none;
  const room = levelById(plan.nodeId);

  card.innerHTML = `
    <header class="sp-head">
      <div>
        <p class="sp-kicker">Endless Ascension · Week ${esc(period)}</p>
        <h2 id="sp-head">The Abyssal Spire</h2>
        <p class="sp-sub">Climb infinite escalating floors under this week's mutator. Every 5th floor is a Boss Floor (+25 ◆ Runeshards per clear).</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>

    <div class="sp-stats">
      <div class="sp-stat">
        <div class="sp-stat-label">Next Floor</div>
        <div class="sp-stat-val">Floor ${plan.floor}${plan.isBoss ? ' ★ Boss' : ''}</div>
      </div>
      <div class="sp-stat">
        <div class="sp-stat-label">Highest Cleared</div>
        <div class="sp-stat-val">Floor ${st.highestFloor}</div>
      </div>
      <div class="sp-stat">
        <div class="sp-stat-label">Party Scaling</div>
        <div class="sp-stat-val">Lv ${plan.partyLevel} · NG+${plan.tier}</div>
      </div>
    </div>

    <div class="sp-mutator">
      <div>
        <h3>${plan.mutator.icon} Weekly Mutator: ${esc(plan.mutator.name)}</h3>
        <p>${esc(plan.mutator.desc)} · Next arena: <b>${esc(room?.name ?? plan.nodeId)}</b>.</p>
      </div>
      <span class="sp-weather-pill">${w.icon} ${esc(w.name)}</span>
    </div>

    <div class="sp-board">
      <h4>Top Spire Climbers (${esc(period)})</h4>
      <div id="sp-board-rows"><span style="font-size:12px;opacity:0.7">Loading live Spire rankings...</span></div>
    </div>

    <footer class="sp-foot">
      <span style="font-size:12px;opacity:0.75">Total Spire clears: <b>${st.totalClears}</b></span>
      <button type="button" class="sp-launch" id="sp-ascend">Ascend Floor ${plan.floor} →</button>
    </footer>
  `;

  card.querySelector('#sp-ascend').addEventListener('click', () => {
    p.close();
    onAscend?.(plan);
  });

  p.open(opener);

  fetchSpireBoard(period).then((entries) => {
    const box = card.querySelector('#sp-board-rows');
    if (!box) return;
    if (!entries.length) {
      box.innerHTML = '<span style="font-size:12px;opacity:0.7">No climbs posted yet this week — clear Floor 1 to claim #1!</span>';
      return;
    }
    box.innerHTML = entries.slice(0, 5).map((e, i) => `
      <div class="sp-row">
        <span>#${i + 1} <b>${esc(e.name)}</b></span>
        <span>Floor ${e.floor} · ${e.rounds} rds</span>
      </div>
    `).join('');
  });
}
