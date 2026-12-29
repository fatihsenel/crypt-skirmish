// Seeded Race & Chaos Wheel modal (lazy-loaded by src/main.js).

import '../styles/race.css';
import { Overlay } from './overlay.js';
import { CHAOS_LIST, encodeRaceCode, decodeRaceCode } from '../game/chaosRace.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'race';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'rc-head');
  el.innerHTML = '<div class="overlay-card rc-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

export function openRaceModal({ opener = null, onLaunch } = {}) {
  const p = ensurePanel();
  const card = el.querySelector('.rc-card');
  let mode = 'gauntlet';
  let seed = (Math.floor(Math.random() * 0xfffff) || 4242);
  let chaos = true;
  let status = '';

  const render = () => {
    const code = encodeRaceCode({ mode, seed, chaos });
    card.innerHTML = `
      <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
        <div>
          <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#c084fc">Streamer &amp; Head-to-Head Trials</p>
          <h2 id="rc-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">Seeded Race &amp; Chaos Wheel</h2>
          <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">Share a Race Code so two players run the exact same rooms, drafts, and dice rolls side-by-side.</p>
        </div>
        <button type="button" class="close-x" data-close aria-label="Close">✕</button>
      </header>

      <div class="rc-code-box">
        <input type="text" class="rc-input" id="rc-code" value="${esc(code)}" aria-label="Seeded Race Code" />
        <button type="button" class="quiet" id="rc-roll">🎲 New Seed</button>
        <button type="button" class="quiet" id="rc-copy">Copy Code</button>
      </div>
      ${status ? `<div style="font-size:12px;color:#60c8ff">${esc(status)}</div>` : ''}

      <div class="rc-row">
        <label class="rc-toggle">
          <input type="radio" name="rc-mode" value="gauntlet"${mode === 'gauntlet' ? ' checked' : ''} />
          Draft Gauntlet Race
        </label>
        <label class="rc-toggle">
          <input type="radio" name="rc-mode" value="spire"${mode === 'spire' ? ' checked' : ''} />
          Abyssal Spire Race
        </label>
        <label class="rc-toggle" style="border-color:rgba(255,138,61,0.55);background:rgba(255,138,61,0.14);color:#ffd7ba">
          <input type="checkbox" id="rc-chaos"${chaos ? ' checked' : ''} />
          🎡 Chaos Wheel (Twist Every 2 Rounds)
        </label>
      </div>

      <div>
        <h3 style="margin:0 0 8px;font-size:12px;letter-spacing:0.1em;text-transform:uppercase;color:#f0cf7b">Chaos Wheel Twists</h3>
        <div class="rc-wheel">
          ${CHAOS_LIST.map((t) => `
            <div class="rc-twist">
              <strong>${t.icon} ${esc(t.name)}</strong>
              <span>${esc(t.desc)}</span>
            </div>
          `).join('')}
        </div>
      </div>

      <footer style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <span style="font-size:12px;opacity:0.75">Paste any friend's <code>RACE-...</code> code above to join their seed.</span>
        <button type="button" class="rc-launch" id="rc-launch">Launch Seeded Race →</button>
      </footer>
    `;

    card.querySelector('#rc-roll').addEventListener('click', () => {
      seed = Math.floor(Math.random() * 0xfffff) || 1337;
      status = '';
      render();
    });
    card.querySelector('#rc-copy').addEventListener('click', () => {
      const val = card.querySelector('#rc-code').value;
      navigator.clipboard?.writeText(val).catch(() => {});
      status = `✓ Copied ${val} to clipboard!`;
      render();
    });
    card.querySelectorAll('input[name="rc-mode"]').forEach((r) => r.addEventListener('change', () => {
      mode = r.value;
      status = '';
      render();
    }));
    card.querySelector('#rc-chaos').addEventListener('change', (ev) => {
      chaos = ev.target.checked;
      status = '';
      render();
    });
    card.querySelector('#rc-launch').addEventListener('click', () => {
      const parsed = decodeRaceCode(card.querySelector('#rc-code').value);
      if (!parsed) {
        status = 'Invalid Race Code format (expected e.g. RACE-GT-4F9A-C).';
        render();
        return;
      }
      p.close();
      onLaunch?.(parsed);
    });
  };

  render();
  p.open(opener);
}
