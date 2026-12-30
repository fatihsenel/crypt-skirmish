// Interactive Crypt Choice Events modal (lazy-loaded by src/main.js).

import '../styles/cryptEvents.css';
import { Overlay } from './overlay.js';
import {
  pickNextEvent,
  bestHeroForStat,
  statLabel,
  resolveEventChoice,
  loadPendingEventBoon,
} from '../game/cryptEvents.js';
import { grantRuneshards } from '../game/runeforge.js';
import { grantSeasonXp } from '../game/seasonPass.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;
let currentEvent = null;
let lastResult = null;
let ctx = { party: null, onGold: null };

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'crypt-events';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'ce-head');
  el.innerHTML = '<div class="overlay-card ce-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

function render() {
  const card = el.querySelector('.ce-card');
  const boon = loadPendingEventBoon();
  const ev = currentEvent;

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#f0cf7b">Crypt Dilemma · Skill Checks</p>
        <h2 id="ce-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:23px;color:#f0cf7b">${ev.icon} ${esc(ev.title)}</h2>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>
    ${boon ? `<div class="ce-boon">✨ Active boon for next fight: <b>${esc(boon.label)}</b></div>` : ''}
    <div class="ce-story">“${esc(ev.story)}”</div>
    ${lastResult ? renderResult(lastResult) : renderChoices(ev)}
    <footer class="ce-foot">
      <button type="button" class="quiet" id="ce-reroll">Draw Another Event</button>
      <button type="button" class="primary" data-close>Done</button>
    </footer>
  `;

  card.querySelector('#ce-reroll')?.addEventListener('click', () => {
    currentEvent = pickNextEvent(Date.now() + Math.floor(Math.random() * 99999));
    lastResult = null;
    render();
  });

  for (const btn of card.querySelectorAll('[data-choice]')) {
    btn.addEventListener('click', () => {
      const res = resolveEventChoice(ev.id, btn.dataset.choice, ctx.party);
      if (!res.ok) return;
      if (res.outcome.gold && ctx.onGold) ctx.onGold(res.outcome.gold);
      if (res.outcome.shards) grantRuneshards(res.outcome.shards);
      if (res.outcome.seasonXp) grantSeasonXp(res.outcome.seasonXp);
      lastResult = res;
      render();
    });
  }
}

function renderChoices(ev) {
  return `<div class="ce-choices">${ev.choices.map((c) => {
    let odds = '<span class="ce-odds">Guaranteed outcome</span>';
    if (c.stat && c.dc) {
      const hero = bestHeroForStat(ctx.party, c.stat);
      const chance = Math.max(5, Math.min(95, (21 - (c.dc - hero.bonus)) * 5));
      odds = `<span class="ce-odds">${esc(hero.name)} · ${esc(statLabel(c.stat))} +${hero.bonus} vs DC ${c.dc} (${chance}%)</span>`;
    }
    return `<button type="button" class="ce-choice" data-choice="${esc(c.id)}">
      <b>${esc(c.label)}</b>
      <small>${esc(c.desc)}</small>
      ${odds}
    </button>`;
  }).join('')}</div>`;
}

function renderResult(res) {
  const { check, outcome } = res;
  const win = !check || check.success;
  const tags = [
    outcome.gold ? `💰 +${outcome.gold} Gold` : null,
    outcome.shards ? `💎 +${outcome.shards} Runeshards` : null,
    outcome.seasonXp ? `🔥 +${outcome.seasonXp} Season XP` : null,
    outcome.boon ? `✨ ${outcome.boon.label}` : null,
  ].filter(Boolean);
  return `<div class="ce-result ${win ? 'win' : 'fail'}">
    ${check ? `<div class="ce-roll">${esc(check.hero.name)} rolls ${esc(statLabel(check.stat))}: d20(${check.d20}) + ${check.bonus} = ${check.total} vs DC ${check.dc} — ${check.success ? 'SUCCESS!' : 'FAILED'}</div>` : '<div class="ce-roll">Choice Sealed</div>'}
    <p style="margin:0;font-size:13.5px;line-height:1.45">${esc(outcome.text)}</p>
    ${tags.length ? `<div class="ce-tags">${tags.map((t) => `<span class="ce-tag">${esc(t)}</span>`).join('')}</div>` : ''}
  </div>`;
}

export function openCryptEventsModal({ opener = null, party = null, onGold = null } = {}) {
  ctx = { party, onGold };
  if (!currentEvent) currentEvent = pickNextEvent(Date.now());
  lastResult = null;
  ensurePanel();
  render();
  panel.open(opener);
}
