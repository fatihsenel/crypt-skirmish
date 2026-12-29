// Champion Trials — 4v4 Async PvP Ghost Arena modal (lazy-loaded by src/main.js).
// Uses .overlay + .overlay-card + .close-x from src/styles/overlays.css.

import '../styles/trials.css';
import { Overlay } from './overlay.js';
import { TEMPLATES } from '../game/units.js';
import { ALL_RELICS } from '../game/gauntlet.js';
import { fetchGhosts, uploadGhost, HOUSE_GHOSTS } from '../game/trials.js';
import { loadCallsign } from '../leaderboard.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'trials';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'tr-head');
  el.innerHTML = '<div class="overlay-card tr-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

export async function openTrials({ opener = null, onChallenge, currentSquad = null } = {}) {
  const p = ensurePanel();
  const card = el.querySelector('.tr-card');
  let ghosts = [...HOUSE_GHOSTS];

  const render = (statusMsg = '') => {
    card.innerHTML = `
      <header class="camp-head">
        <div>
          <p class="tr-kicker">4v4 Async PvP Ghost Arena</p>
          <h2 id="tr-head">Champion Trials</h2>
          <p class="muted" style="margin:3px 0 0;font-size:12.5px">Battle rival 4-hero Champion Ghosts inside the Colosseum (Arcane Obelisk, Floodgate, Blood Shrine &amp; Powder Kegs).</p>
        </div>
        <button type="button" class="close-x" data-close aria-label="Close">✕</button>
      </header>
      <div class="tr-list">
        ${ghosts.map((g, i) => `
          <div class="tr-row">
            <div class="tr-info">
              <div class="tr-name">
                <span>${esc(g.name)}</span>
                <span class="tr-power">Lv ${g.level} · ⚡ ${g.power}</span>
              </div>
              <div class="tr-chips">
                ${['F', 'W', 'R', 'C'].map((s) => `<span class="tr-chip">${esc(TEMPLATES[g.classes?.[s] ?? s]?.cls ?? s)}</span>`).join('')}
                ${(g.relics ?? []).map((r) => `<span class="tr-chip relic">✦ ${esc(ALL_RELICS[r]?.name ?? r)}</span>`).join('')}
              </div>
            </div>
            <button type="button" class="primary" data-fight="${i}">Challenge 4v4 →</button>
          </div>
        `).join('')}
      </div>
      <footer class="tr-foot">
        <span class="tr-status" aria-live="polite">${esc(statusMsg)}</span>
        <div style="display:flex;gap:8px">
          <button type="button" data-action="upload">Upload My Squad</button>
          <button type="button" class="quiet" data-close>Close</button>
        </div>
      </footer>
    `;
  };

  render('Loading live Champion Ghosts…');
  p.open(opener);

  card.onclick = async (ev) => {
    const fightBtn = ev.target.closest('button[data-fight]');
    if (fightBtn) {
      const ghost = ghosts[Number(fightBtn.dataset.fight)];
      if (ghost) {
        p.close();
        onChallenge?.(ghost);
      }
      return;
    }
    if (ev.target.closest('button[data-action="upload"]')) {
      const sq = currentSquad?.() ?? { level: 5, classes: { F: 'F', W: 'W', R: 'R', C: 'C' }, relics: [] };
      const ok = await uploadGhost({
        name: loadCallsign(),
        level: sq.level,
        power: sq.level * 100 + (sq.relics?.length ?? 0) * 40,
        classes: sq.classes,
        relics: sq.relics ?? [],
      });
      render(ok ? '✓ Squad uploaded to the Champion Trials ladder!' : 'Squad ready locally (turn on Play Stats in Settings to upload).');
    }
  };

  ghosts = await fetchGhosts();
  if (!el.hidden) render(`${ghosts.length} Champion Ghosts ready to challenge.`);
}
