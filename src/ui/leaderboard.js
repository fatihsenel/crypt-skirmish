// Daily & weekly leaderboard panel, lazy-loaded when the player clicks "Leaderboard"
// so its styles and code stay off the title screen's bundle budget.

import '../styles/leaderboard.css';
import { Overlay } from './overlay.js';
import { decodeFight } from '../game/fightLink.js';
import { fetchLeaderboard, loadCallsign, saveCallsign } from '../leaderboard.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;
let currentWatch = null;
let reqId = 0;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'leaderboard';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'lb-head');
  el.innerHTML = `
    <div class="overlay-card narrow lb-card">
      <div class="lb-head">
        <div class="lb-title">
          <h2 id="lb-head">Leaderboard</h2>
          <p class="lb-sub"></p>
        </div>
        <button type="button" class="close-x" data-close aria-label="Close leaderboard">✕</button>
      </div>
      <div class="lb-callsign">
        <label for="lb-name-input">Your name</label>
        <input id="lb-name-input" type="text" maxlength="18" autocomplete="off" spellcheck="false" placeholder="Wanderer" />
        <span class="lb-saved" aria-live="polite"></span>
      </div>
      <div class="lb-body" aria-live="polite"></div>
      <p class="lb-foot">Ranked by fewest rounds, then fewest falls, then least damage taken. Winning runs are posted when anonymous play stats are on.</p>
    </div>
  `;
  document.body.append(el);
  panel = new Overlay(el);

  const input = el.querySelector('#lb-name-input');
  const saved = el.querySelector('.lb-saved');
  let timer = 0;
  const commit = () => {
    const clean = saveCallsign(input.value);
    input.value = clean;
    saved.textContent = 'Saved';
    clearTimeout(timer);
    timer = setTimeout(() => { saved.textContent = ''; }, 1400);
  };
  input.addEventListener('change', commit);
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      commit();
      input.blur();
    }
  });

  el.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('button[data-code]');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    const prev = btn.textContent;
    btn.textContent = 'Loading…';
    const rec = await decodeFight(btn.dataset.code);
    if (!rec) {
      btn.textContent = 'Old rules';
      return;
    }
    btn.disabled = false;
    btn.textContent = prev;
    panel.close();
    currentWatch?.(rec);
  });

  return panel;
}

export function renderScores(body, scores, ok, mode) {
  if (!ok) {
    body.innerHTML = '<p class="lb-msg">Could not reach the leaderboard right now.</p>';
    return;
  }
  if (!scores.length) {
    if (mode === 'gauntlet') {
      body.innerHTML = '<p class="lb-msg">No Gauntlet clears yet. Complete a 5-room Draft Gauntlet to claim #1.</p>';
      return;
    }
    const when = mode === 'weekly' ? 'this week’s' : 'today’s';
    body.innerHTML = `<p class="lb-msg">No winning runs yet. Clear ${when} crypt to claim #1.</p>`;
    return;
  }
  body.innerHTML = `<ol class="lb-list">${scores.map((s, i) => {
    const rank = i + 1;
    const cls = rank <= 3 ? ` top-${rank}` : '';
    const rounds = `${s.rounds}r`;
    const downed = s.downed === 0 ? 'No falls' : `${s.downed} fall${s.downed === 1 ? '' : 's'}`;
    const dmg = `${s.dmgTaken} dmg`;
    return `<li class="lb-row${cls}">
      <span class="lb-rank" aria-label="Rank ${rank}">${rank}</span>
      <span class="lb-name">${esc(s.name)}</span>
      <span class="lb-stats">
        <span class="lb-rounds" title="Rounds">${rounds}</span>
        <span title="Heroes downed">${downed}</span>
        <span title="Damage taken">${dmg}</span>
      </span>
      <button type="button" class="lb-watch" data-code="${esc(s.code)}" aria-label="Watch ${esc(s.name)}’s replay">▶ Watch</button>
    </li>`;
  }).join('')}</ol>`;
}

/** Open the leaderboard modal for today's daily or this week's elite crypt. */
export async function openLeaderboard({ mode, period, roomName, opener, onWatch }) {
  const p = ensurePanel();
  currentWatch = onWatch;
  el.querySelector('#lb-head').textContent = mode === 'gauntlet'
    ? 'Draft Gauntlet Leaderboard'
    : mode === 'weekly' ? 'Weekly Elite Leaderboard' : 'Daily Crypt Leaderboard';
  el.querySelector('.lb-sub').textContent = `${roomName} · ${period}`;
  el.querySelector('#lb-name-input').value = loadCallsign();
  el.querySelector('.lb-saved').textContent = '';
  const body = el.querySelector('.lb-body');
  body.innerHTML = '<p class="lb-msg">Loading scores…</p>';
  p.open(opener);

  const id = ++reqId;
  const { ok, scores } = await fetchLeaderboard(mode, period);
  if (id !== reqId || el.hidden) return;
  renderScores(body, scores, ok, mode);
}
