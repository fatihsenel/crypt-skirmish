// Auto-Director Highlight Reel Studio modal & Live Director Lower-Third (lazy-loaded).

import '../styles/highlightReel.css';
import { Overlay } from './overlay.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;
let capEl = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'highlight-reel-modal';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'hr-head');
  el.innerHTML = '<div class="overlay-card hr-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

/** Show or hide the live cinema lower-third caption during Auto-Director Reel playback. */
export function showDirectorCaption(info = null) {
  if (typeof document === 'undefined') return;
  if (!info) {
    if (capEl) capEl.hidden = true;
    return;
  }
  if (!capEl) {
    capEl = document.createElement('aside');
    capEl.id = 'director-caption';
    capEl.setAttribute('aria-live', 'polite');
    document.body.append(capEl);
  }
  capEl.hidden = false;
  capEl.style.borderLeftColor = info.accent || '#f0cf7b';
  capEl.innerHTML = `
    <div class="dc-kicker">${esc(info.kicker || 'AUTO-DIRECTOR REEL')}</div>
    <div class="dc-title">${esc(info.title || '')}</div>
    ${info.sub ? `<div class="dc-sub">${esc(info.sub)}</div>` : ''}
  `;
}

export function openHighlightReelModal({
  opener = null,
  roomName = 'Crypt Skirmish',
  highlights = [],
  canRecord = typeof MediaRecorder !== 'undefined',
  onPlayReel = null,
  onRecordReel = null,
  onJump = null,
} = {}) {
  ensurePanel();
  const card = el.querySelector('.hr-card');
  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 3px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#60c8ff">Auto-Director · ${highlights.length} Top Play${highlights.length === 1 ? '' : 's'} Detected</p>
        <h2 id="hr-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:23px;color:#f0cf7b">🎬 Highlight Reel Studio</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">${esc(roomName)} — Auto-Director cuts straight to your biggest Crits, Stagger Breaks, Combos &amp; Final Blows with 3D Action Cam.</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>
    <div class="hr-list">
      ${highlights.length ? highlights.map((h, i) => `
        <article class="hr-item" style="--hl-accent:${esc(h.accent || '#f0cf7b')}">
          <div class="hr-meta">
            <span class="hr-ico" aria-hidden="true">${h.icon}</span>
            <div style="min-width:0">
              <h3>#${i + 1} · ${esc(h.title)}</h3>
              <p>Round ${h.round} · ${esc(h.subtitle)}</p>
            </div>
          </div>
          <button type="button" class="quiet" data-jump="${i}">▶ Watch</button>
        </article>`).join('') : '<p style="margin:8px 0;color:var(--muted)">Play a battle first to generate a Highlight Reel!</p>'}
    </div>
    <footer class="hr-foot">
      <div class="hr-actions">
        <button type="button" class="primary" id="hr-play-all" ${highlights.length ? '' : 'disabled'}>🎬 Play Auto-Director Reel</button>
        <button type="button" id="hr-rec-webm" ${highlights.length && canRecord ? '' : 'disabled'} title="${canRecord ? 'Auto-play all highlights and download a .webm video clip' : 'MediaRecorder not available in this browser'}">⏺ Record &amp; Export WebM</button>
      </div>
      <span style="font-size:11.5px;color:rgba(235,224,200,0.68)">Exports 30fps WebM for itch.io / Discord / X</span>
    </footer>
  `;

  for (const btn of card.querySelectorAll('[data-jump]')) {
    btn.addEventListener('click', () => {
      const h = highlights[Number(btn.dataset.jump)];
      if (!h) return;
      panel.close();
      onJump?.(h);
    });
  }
  card.querySelector('#hr-play-all')?.addEventListener('click', () => {
    panel.close();
    onPlayReel?.(highlights);
  });
  card.querySelector('#hr-rec-webm')?.addEventListener('click', () => {
    panel.close();
    onRecordReel?.(highlights);
  });

  panel.open(opener);
}
