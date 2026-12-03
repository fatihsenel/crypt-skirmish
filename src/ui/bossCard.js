/**
 * A named foe's title card: the first time one comes into sight in a fight, a brushed ink banner in
 * the act's colour sweeps across the top of the screen with its portrait (render/portraits.js),
 * its name and its title, holds a moment and wipes away. Drawn only, never in the way of a tap
 * (pointer-events none), and said to screen readers. Under reduced motion it fades in and out in
 * place. Its styles are styles/flourish.css, loaded with the game.
 */
import { announce } from './announce.js';

/** The ink of each act (render/mood.js `actFor`): indigo, grave-green, violet, amber, ember, glacier. */
export const ACT_INK = ['#2c3f78', '#2f5e3a', '#5a3a8c', '#a5681a', '#a3291b', '#4d93c4'];

const HOLD = 2300; // ms on screen before it wipes away
let shown = null;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// The brush stroke: a long ragged swipe, heavier at the start and splitting into bristles at the end.
const STROKE = 'M14 62 C40 30 120 22 240 26 C360 30 470 22 560 30 C600 34 640 40 668 52 L680 58 L652 60 L688 70 L640 72 L672 84 L610 86 C520 96 400 100 280 98 C170 96 80 104 30 96 C8 92 2 78 14 62 Z';
const BRISTLES = 'M90 34 C200 28 330 30 470 30 M70 92 C190 94 320 92 470 90 M120 46 C260 42 420 44 600 50';

/**
 * Shows `u`'s card. `act` picks the ink; `portrait` is a data URL, or a function asked again
 * for a moment while the portrait is still being drawn (a monogram until then).
 * Returns the card's element, which removes itself.
 */
export function showBossCard(u, { act = 0, portrait = null, calm = false } = {}) {
  shown?.remove();
  shown = null;
  const card = document.createElement('div');
  card.className = `boss-card${calm ? ' still' : ''}`;
  card.style.setProperty('--ink', ACT_INK[act] ?? ACT_INK[0]);
  card.setAttribute('aria-hidden', 'true');
  const id = `bc${Math.random().toString(36).slice(2, 7)}`;
  const pic = typeof portrait === 'function' ? portrait : () => portrait;
  const first = pic();
  card.innerHTML = `
    <svg class="brush" viewBox="0 0 700 120" preserveAspectRatio="none">
      <defs><filter id="${id}" x="-5%" y="-20%" width="110%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035 0.6" numOctaves="2" seed="${u.code.charCodeAt(0)}" />
        <feDisplacementMap in="SourceGraphic" scale="9" />
      </filter></defs>
      <g filter="url(#${id})">
        <path class="ink" d="${STROKE}" />
        <path class="bristle" d="${BRISTLES}" />
      </g>
    </svg>
    <div class="face">${first ? `<img src="${first}" alt="">` : `<b>${esc(u.name[0])}</b>`}</div>
    <div class="words"><span class="title">${esc(u.cls ?? '')}</span><strong>${esc(u.name)}</strong></div>`;
  document.body.append(card);
  // Just under the turn order and the folded Controls (a phone's are taller and lower).
  const below = ['#initiative', '#round-mark', '#help']
    .map((q) => document.querySelector(q)?.getBoundingClientRect())
    .filter((r) => r?.height && r.height < 90 && r.top < innerHeight * 0.4)
    .reduce((y, r) => Math.max(y, r.bottom), 0);
  if (below) card.style.top = `${Math.round(below + 22)}px`;
  // A toast (a new bestiary entry, often this very foe) drops under the card while it shows.
  document.body.style.setProperty('--boss-card-under', `${Math.round(card.getBoundingClientRect().bottom + 8)}px`);
  document.body.classList.add('boss-carded');
  if (!first) { // its portrait is drawn on demand: swap it in when it's ready
    let tries = 0;
    const poll = setInterval(() => {
      const url = pic();
      if (url) card.querySelector('.face').innerHTML = `<img src="${url}" alt="">`;
      if (url || ++tries > 12 || !card.isConnected) clearInterval(poll);
    }, 150);
  }
  shown = card;
  announce(`${u.name}, ${u.cls ?? ''}.`);
  setTimeout(() => card.classList.add('out'), HOLD);
  setTimeout(() => {
    card.remove();
    if (shown !== card) return;
    shown = null;
    document.body.classList.remove('boss-carded');
  }, HOLD + 700);
  return card;
}
