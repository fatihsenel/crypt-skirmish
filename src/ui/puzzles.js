// Tactical Chess Puzzles ("Crypt Trial Chambers") modal (lazy-loaded by src/main.js).

import '../styles/puzzles.css';
import { Overlay } from './overlay.js';
import { CRYPT_PUZZLES, loadPuzzleProgress } from '../game/puzzles.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;
let onPlayFn = null;
const revealedHints = new Set();

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'puzzles-modal';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'pz-head');
  el.innerHTML = '<div class="overlay-card pz-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

function starIcons(n) {
  return Array.from({ length: 3 }, (_, i) => `<span class="${i < n ? '' : 'off'}">★</span>`).join('');
}

function render() {
  const card = el.querySelector('.pz-card');
  const prog = loadPuzzleProgress();
  const totalStars = Object.values(prog).reduce((s, r) => s + (r?.stars ?? 0), 0);
  const maxStars = CRYPT_PUZZLES.length * 3;
  const solvedCount = Object.keys(prog).length;

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#60c8ff">Tactical Chess Trials · ${solvedCount}/${CRYPT_PUZZLES.length} Solved · ★ ${totalStars}/${maxStars}</p>
        <h2 id="pz-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">Crypt Trial Chambers</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">Fixed-seed 1–2 turn tactical puzzles. Beat Par for ★★★ and earn Runeshards + Lore Chapters!</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>
    <div class="pz-grid">
      ${CRYPT_PUZZLES.map((p) => {
        const rec = prog[p.id];
        const stars = rec?.stars ?? 0;
        const showHint = revealedHints.has(p.id);
        return `<article class="pz-item ${rec ? 'solved' : ''}">
          <div>
            <div class="pz-top">
              <h3>#${p.number} ${esc(p.title)}</h3>
              <span class="pz-stars" aria-label="${stars} of 3 stars">${starIcons(stars)}</span>
            </div>
            <div class="pz-meta" style="margin-top:5px">
              <span class="pz-chip">${esc(p.mechanic)}</span>
              <span>Par ${p.par} turn${p.par === 1 ? '' : 's'}</span>
              ${rec ? `<span>Best: ${rec.bestRounds}t</span>` : ''}
            </div>
          </div>
          ${showHint ? `<p class="pz-hint">💡 ${esc(p.hint)}</p>` : ''}
          <div class="pz-actions">
            <button type="button" class="quiet" data-hint="${esc(p.id)}">${showHint ? 'Hide Hint' : 'Hint'}</button>
            <button type="button" class="primary" data-play="${esc(p.id)}">▶ ${rec ? 'Replay' : 'Play Puzzle'}</button>
          </div>
        </article>`;
      }).join('')}
    </div>
  `;

  for (const btn of card.querySelectorAll('[data-hint]')) {
    btn.addEventListener('click', () => {
      const id = btn.dataset.hint;
      if (revealedHints.has(id)) revealedHints.delete(id);
      else revealedHints.add(id);
      render();
    });
  }
  for (const btn of card.querySelectorAll('[data-play]')) {
    btn.addEventListener('click', () => {
      const p = CRYPT_PUZZLES.find((x) => x.id === btn.dataset.play);
      if (!p) return;
      panel.close();
      onPlayFn?.(p);
    });
  }
}

export function openPuzzlesModal({ opener = null, onPlay = null } = {}) {
  if (onPlay) onPlayFn = onPlay;
  ensurePanel();
  render();
  panel.open(opener);
}
