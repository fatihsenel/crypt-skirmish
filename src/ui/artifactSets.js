// Artifact Sets & Awakened (+1) Relic Evolution modal (lazy-loaded by src/main.js).

import '../styles/artifactSets.css';
import { Overlay } from './overlay.js';
import { ARTIFACT_SETS, AWAKEN_COST, loadAwakenedRelics, awakenRelic } from '../game/artifactSets.js';
import { ALL_RELICS } from '../game/gauntlet.js';
import { loadRuneforge, saveRuneforge } from '../game/runeforge.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'artifact-sets';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'as-head');
  el.innerHTML = '<div class="overlay-card as-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

function render() {
  const card = el.querySelector('.as-card');
  const awakened = loadAwakenedRelics();
  const rf = loadRuneforge();

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#60c8ff">2-Piece Set Bonuses &amp; +1 Awakening</p>
        <h2 id="as-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">Artifact Sets &amp; Awakening</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">Collect both relics in a set during Gauntlet, Campaign, or Sandbox to trigger its 2-piece bonus. Awaken (+1) relics permanently grant +3 Temp HP per awakened relic.</p>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <span style="padding:5px 11px;border-radius:999px;background:rgba(56,189,248,0.14);border:1px solid rgba(96,200,255,0.45);color:#cceeff;font-size:12px;font-weight:600">◆ ${rf.shards} Shards</span>
        <button type="button" class="close-x" data-close aria-label="Close">✕</button>
      </div>
    </header>

    <div class="as-grid">
      ${ARTIFACT_SETS.map((s) => `
        <article class="as-set">
          <h3>${s.icon} ${esc(s.name)}</h3>
          <p style="margin:0;font-size:12px;color:${s.color}"><b>2-Piece Bonus:</b> ${esc(s.bonus2)}</p>
          <div class="as-relics">
            ${s.relics.map((id) => {
              const r = ALL_RELICS[id] ?? { name: id };
              const done = awakened.includes(id);
              return `<div class="as-relic-row">
                <span>${esc(r.name)}${done ? ' <b style="color:#f0cf7b">+1</b>' : ''}</span>
                ${done
                  ? '<span style="color:#f0cf7b;font-size:11px;font-weight:600">✦ Awakened</span>'
                  : `<button type="button" class="as-btn" data-awaken="${id}"${rf.shards < AWAKEN_COST ? ' disabled' : ''}>Awaken (${AWAKEN_COST} ◆)</button>`}
              </div>`;
            }).join('')}
          </div>
        </article>
      `).join('')}
    </div>
  `;

  card.querySelectorAll('[data-awaken]').forEach((b) => b.addEventListener('click', () => {
    const curRf = loadRuneforge();
    const res = awakenRelic(b.dataset.awaken, curRf.shards);
    if (res.ok) {
      curRf.shards -= res.cost;
      saveRuneforge(curRf);
      render();
    }
  }));
}

export function openArtifactSetsModal({ opener = null } = {}) {
  const p = ensurePanel();
  render();
  p.open(opener);
}
