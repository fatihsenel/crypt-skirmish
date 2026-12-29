// Seasonal Mastery Track — "Season of Embers" modal (lazy-loaded by src/main.js).

import '../styles/seasonPass.css';
import { Overlay } from './overlay.js';
import { SEASON_NAME, SEASON_TIERS, XP_PER_TIER, loadSeasonPass, currentSeasonTier, claimSeasonTier } from '../game/seasonPass.js';
import { grantRuneshards } from '../game/runeforge.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'season-pass';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'ss-head');
  el.innerHTML = '<div class="overlay-card ss-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

function render() {
  const card = el.querySelector('.ss-card');
  const st = loadSeasonPass();
  const tier = currentSeasonTier(st.xp);
  const pct = Math.min(100, Math.round((st.xp / (SEASON_TIERS.length * XP_PER_TIER)) * 100));

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#ff8a3d">Free 20-Tier Mastery Track · Tier ${tier}/20</p>
        <h2 id="ss-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">${esc(SEASON_NAME)}</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">Earn Season XP from cleared rooms (+40), Spire floors (+60), Champion Trials (+75), and Mythic Raids (+100).</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>

    <div>
      <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px">
        <span>Total Season XP: <b style="color:#f0cf7b">${st.xp.toLocaleString()}</b> / ${(SEASON_TIERS.length * XP_PER_TIER).toLocaleString()}</span>
        <span>${pct}% Complete</span>
      </div>
      <div class="ss-bar"><span style="width:${pct}%"></span></div>
    </div>

    <div class="ss-grid">
      ${SEASON_TIERS.map((t) => {
        const unlocked = st.xp >= t.xpRequired;
        const claimed = st.claimed.includes(t.tier);
        return `<article class="ss-tier${claimed ? ' claimed' : unlocked ? ' ready' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong style="color:#f0cf7b">Tier ${t.tier}</strong>
            <span style="font-size:10px;opacity:0.65">${t.xpRequired} XP</span>
          </div>
          <div style="color:${t.title ? '#ff8a3d' : '#cceeff'};min-height:28px">${esc(t.label)}</div>
          <button type="button" class="ss-btn" data-claim-tier="${t.tier}"${!unlocked || claimed ? ' disabled' : ''}>
            ${claimed ? '✓ Claimed' : unlocked ? 'Claim Reward' : 'Locked'}
          </button>
        </article>`;
      }).join('')}
    </div>
  `;

  card.querySelectorAll('[data-claim-tier]').forEach((b) => b.addEventListener('click', () => {
    const res = claimSeasonTier(Number(b.dataset.claimTier));
    if (res.ok) {
      grantRuneshards(res.shards);
      render();
    }
  }));
}

export function openSeasonPassModal({ opener = null } = {}) {
  const p = ensurePanel();
  render();
  p.open(opener);
}
