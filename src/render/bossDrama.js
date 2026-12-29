// Dynamic Boss Intro & Phase-Transition Cinematic Title Card (Item 5 — lazy-loaded).

import { calm } from './tween.js';

export const BOSS_TITLES = {
  sanctum: { name: 'Morvath', epithet: 'Lord of the Fallen Sanctum', phase2: 'Darkness Descends', color: '#b47aff' },
  barrow: { name: 'Varek', epithet: 'The Barrow King', phase2: 'Rally of the Dead', color: '#8ad4a4' },
  throne: { name: 'Ysolde', epithet: 'The Weeping Queen', phase2: 'Banshee’s Lament', color: '#7ce4ff' },
  tomb: { name: 'Nekhet', epithet: 'Sovereign of the Hollow Tomb', phase2: 'Curse of the Sands', color: '#f0c45c' },
  labyrinth: { name: 'Tharok', epithet: 'Breaker of the Labyrinth', phase2: 'Earthshaker’s Fury', color: '#ff7a48' },
  hoard: { name: 'Skarnvald', epithet: 'Rime of the Frozen Deep', phase2: 'Blizzard Unleashed', color: '#88e5ff' },
};

const BY_NAME = Object.fromEntries(Object.values(BOSS_TITLES).map((b) => [b.name, b]));

let cardEl = null;
let timer = 0;

/** Show a dramatic, non-blocking gilded boss title card on Boss Rush entry or Phase 2 transition. */
export function showBossCard(roomOrBossName, { phase2 = false } = {}) {
  if (typeof document === 'undefined') return;
  const info = BOSS_TITLES[roomOrBossName] ?? BY_NAME[roomOrBossName];
  if (!info) return;

  if (!cardEl) {
    cardEl = document.createElement('div');
    cardEl.id = 'boss-drama';
    cardEl.setAttribute('aria-live', 'polite');
    cardEl.style.cssText = [
      'position:fixed', 'top:22%', 'left:50%', 'transform:translateX(-50%) scale(0.96)',
      'z-index:24', 'pointer-events:none', 'text-align:center',
      'padding:14px 32px', 'border-radius:12px',
      'background:linear-gradient(90deg, transparent, rgba(16, 12, 22, 0.94) 18%, rgba(16, 12, 22, 0.94) 82%, transparent)',
      'border-top:1px solid rgba(230, 193, 92, 0.55)', 'border-bottom:1px solid rgba(230, 193, 92, 0.55)',
      'box-shadow:0 16px 48px rgba(0, 0, 0, 0.72)',
      'opacity:0', 'transition:opacity 0.35s ease, transform 0.35s ease',
      'max-width:calc(100vw - 32px)',
    ].join(';');
    document.body.append(cardEl);
  }

  const kicker = phase2 ? `PHASE II · ${info.phase2}` : info.epithet;
  cardEl.innerHTML = `
    <div style="font:700 11px var(--display, Cinzel, serif);letter-spacing:0.18em;text-transform:uppercase;color:${info.color};margin-bottom:4px">${kicker}</div>
    <div style="font:700 clamp(22px, 5vw, 34px) var(--display, Cinzel, serif);letter-spacing:0.08em;text-transform:uppercase;color:#f7ebd2;text-shadow:0 2px 14px rgba(0,0,0,0.85)">${info.name}</div>
  `;
  cardEl.style.opacity = '1';
  cardEl.style.transform = calm() ? 'translateX(-50%) scale(1)' : 'translateX(-50%) scale(1)';

  clearTimeout(timer);
  timer = setTimeout(() => {
    if (!cardEl) return;
    cardEl.style.opacity = '0';
    cardEl.style.transform = 'translateX(-50%) scale(0.96)';
  }, phase2 ? 2200 : 2500);
}
