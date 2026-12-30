// Crypt Lore Grimoire & Mastery Compendium modal (lazy-loaded by src/main.js).

import '../styles/grimoire.css';
import { Overlay } from './overlay.js';
import {
  SYNERGY_CODEX,
  MASTERY_MILESTONES,
  computeCryptMastery,
  claimMasteryMilestone,
} from '../game/grimoire.js';
import { grantRuneshards } from '../game/runeforge.js';
import { grantSeasonXp } from '../game/seasonPass.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;
let tab = 'lore';

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'grimoire-modal';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'gr-head');
  el.innerHTML = '<div class="overlay-card gr-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

function render() {
  const card = el.querySelector('.gr-card');
  const m = computeCryptMastery();

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#f0cf7b">Crypt Mastery ${m.pct}% · Lore ${m.unlockedLore}/${m.totalLore} · Trials ★ ${m.totalStars}/${m.maxStars}</p>
        <h2 id="gr-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">📖 Crypt Lore Grimoire</h2>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>
    <div class="gr-bar-wrap">
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#f6e7c4">
        <b>Overall Crypt Mastery</b>
        <span>${m.pct}%</span>
      </div>
      <div class="gr-track"><div class="gr-fill" style="width:${m.pct}%"></div></div>
      <div class="gr-milestones">
        ${MASTERY_MILESTONES.map((ms) => {
          const claimed = m.claimedMilestones.includes(ms.pct);
          const ready = !claimed && m.pct >= ms.pct;
          return `<button type="button" class="gr-ms ${claimed ? 'claimed' : ready ? 'ready' : ''}" data-claim="${ms.pct}" ${ready ? '' : 'disabled'}>
            <div>${ms.pct}% · ${esc(ms.title)}</div>
            <div style="opacity:0.85">${claimed ? '✓ Claimed' : `💎 +${ms.shards} · 🔥 +${ms.seasonXp}`}</div>
          </button>`;
        }).join('')}
      </div>
    </div>
    <div class="gr-tabs">
      <button type="button" class="gr-tab ${tab === 'lore' ? 'active' : ''}" data-tab="lore">📖 Lore Chronicles (${m.unlockedLore}/${m.totalLore})</button>
      <button type="button" class="gr-tab ${tab === 'synergy' ? 'active' : ''}" data-tab="synergy">⚗ Synergy Compendium (${SYNERGY_CODEX.length})</button>
    </div>
    <div class="gr-list">
      ${tab === 'lore' ? m.chapters.map((ch) => `
        <article class="gr-item ${ch.unlocked ? '' : 'locked'}">
          <h3>${ch.roman}. ${esc(ch.title)}</h3>
          ${ch.unlocked
            ? `<p>${esc(ch.body)}</p>`
            : `<small>🔒 Locked — ${esc(ch.unlockHint)}</small>`}
        </article>`).join('') : SYNERGY_CODEX.map((s) => `
        <article class="gr-item">
          <h3>${s.icon} ${esc(s.name)}</h3>
          <small style="color:#93c5fd">${esc(s.trigger)}</small>
          <p>${esc(s.effect)}</p>
        </article>`).join('')}
    </div>
  `;

  for (const btn of card.querySelectorAll('[data-tab]')) {
    btn.addEventListener('click', () => {
      tab = btn.dataset.tab;
      render();
    });
  }
  for (const btn of card.querySelectorAll('[data-claim]')) {
    btn.addEventListener('click', () => {
      const res = claimMasteryMilestone(Number(btn.dataset.claim));
      if (res.ok) {
        grantRuneshards(res.milestone.shards);
        grantSeasonXp(res.milestone.seasonXp);
        render();
      }
    });
  }
}

export function openGrimoireModal({ opener = null } = {}) {
  ensurePanel();
  render();
  panel.open(opener);
}
