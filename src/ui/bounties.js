// Slayer Bounties & Bestiary Mastery Ranks modal (lazy-loaded by src/main.js).

import '../styles/bounties.css';
import { Overlay } from './overlay.js';
import { dailyBountiesFor, loadBounties, claimBounty, MASTERY_FAMILIES, masteryRank } from '../game/bounties.js';
import { grantRuneshards } from '../game/runeforge.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'bounties';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'bn-head');
  el.innerHTML = '<div class="overlay-card bn-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

function render(dayStr) {
  const card = el.querySelector('.bn-card');
  const st = loadBounties(dayStr);
  const daily = dailyBountiesFor(dayStr);

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#f0cf7b">Daily Contracts · ${esc(dayStr)}</p>
        <h2 id="bn-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">Slayer Bounties &amp; Mastery</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">Complete rotating contracts to earn Runeshards and unlock Callsign Titles. Slay monster families to rank up Bestiary Mastery.</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>

    <div class="bn-list">
      ${daily.map((b) => {
        const cur = Math.min(b.target, st.progress[b.id] ?? 0);
        const done = cur >= b.target;
        const claimed = !!st.claimed[b.id];
        return `<article class="bn-row${done && !claimed ? ' ready' : ''}">
          <div>
            <h3>${esc(b.title)} <span style="font-size:11.5px;color:#60c8ff;font-family:sans-serif">(${cur}/${b.target})</span></h3>
            <p>${esc(b.desc)} · Reward: <b>+${b.reward} ◆</b> &amp; Title <i>"${esc(b.titleUnlock)}"</i></p>
          </div>
          <button type="button" class="bn-claim" data-claim="${b.id}"${!done || claimed ? ' disabled' : ''}>
            ${claimed ? '✓ Claimed' : done ? `Claim +${b.reward} ◆` : 'In Progress'}
          </button>
        </article>`;
      }).join('')}
    </div>

    <div>
      <h3 style="margin:0 0 8px;font-size:12px;letter-spacing:0.1em;text-transform:uppercase;color:#f0cf7b">Bestiary Slayer Mastery</h3>
      <div class="bn-mastery">
        ${MASTERY_FAMILIES.map((f) => {
          const kills = st.kills[f.id] ?? 0;
          const rank = masteryRank(kills);
          return `<div class="bn-fam">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:13px;color:#f6e7c1">${f.icon} ${esc(f.name)}</strong>
              <span style="font-size:11px;color:#f0cf7b">${rank.tier}</span>
            </div>
            <div class="bn-bar"><span style="width:${rank.pct}%"></span></div>
            <span style="font-size:11px;color:rgba(235,224,200,0.72)">${kills}/${rank.next} kills · ${esc(f.perk)}</span>
          </div>`;
        }).join('')}
      </div>
    </div>

    ${st.titles.length ? `<div style="font-size:12px;color:rgba(235,224,200,0.8)">Unlocked Titles: ${st.titles.map((t) => `<b style="color:#f0cf7b">"${esc(t)}"</b>`).join(' · ')}</div>` : ''}
  `;

  card.querySelectorAll('[data-claim]').forEach((b) => b.addEventListener('click', () => {
    const res = claimBounty(dayStr, b.dataset.claim);
    if (res.ok) {
      grantRuneshards(res.reward);
      render(dayStr);
    }
  }));
}

export function openBounties({ opener = null, dayStr = '2026-12-29' } = {}) {
  const p = ensurePanel();
  render(dayStr);
  p.open(opener);
}
