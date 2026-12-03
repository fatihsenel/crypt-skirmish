/**
 * A room's title card: as a new fight's room rises, its name is brushed in ink across the top of
 * the screen with a small sketch of its act (an arch, a barrow stone, a web, a column, a maze, a
 * snowflake) drawing itself beside it, holds a moment and fades. Quieter than a named foe's card
 * (ui/bossCard.js), which takes its place if one shows. Drawn only (pointer-events none); screen
 * readers already hear the room's name from the log. Under reduced motion it fades in and out in
 * place. Its styles are styles/flourish.css, loaded with the game.
 */
import { ACT_INK } from './bossCard.js';

const HOLD = 2400; // ms on screen before it fades
let shown = null;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
/** Each act's name on the card. */
export const ACT_TITLES = ['The Crypt', 'The Barrow', 'The Nest', 'The Sunken Halls', 'The Labyrinth', 'The Frozen Deep'];

// Each act's sketch, as line work in a 48×48 box.
const SKETCH = [
  'M10 44 V20 A14 14 0 0 1 38 20 V44 M16 44 V22 A8 8 0 0 1 32 22 V44 M6 44 H42 M24 14 V8', // an arched door
  'M14 44 V18 A10 10 0 0 1 34 18 V44 M8 44 H40 M24 22 V34 M19 27 H29 M4 44 C10 40 14 41 18 44 M30 44 C34 41 38 40 44 44', // a barrow stone
  'M24 24 L6 6 M24 24 L42 6 M24 24 L6 42 M24 24 L42 42 M24 24 L24 4 M24 24 L24 44 M14 14 Q24 18 34 14 Q30 24 34 34 Q24 30 14 34 Q18 24 14 14 M9 9 Q24 14 39 9 Q34 24 39 39 Q24 34 9 39 Q14 24 9 9', // a web
  'M16 10 H32 M18 14 H30 M19 14 V38 M29 14 V38 M24 14 V38 M16 38 H32 M13 44 H35 M12 10 C16 6 32 6 36 10', // a column
  'M6 6 H42 V42 H6 V12 M12 12 H36 V36 H12 V18 M18 18 H30 V30 H18 M24 24 H30', // a maze
  'M24 4 V44 M7 14 L41 34 M7 34 L41 14 M20 8 L24 12 L28 8 M20 40 L24 36 L28 40 M8 20 L12 18 L10 14 M40 28 L36 30 L38 34 M8 28 L12 30 L10 34 M40 20 L36 18 L38 14', // a snowflake
];

/** Takes the card down (a named foe's card is about to show). */
export function hideRoomCard() {
  shown?.remove();
  shown = null;
}

/**
 * Shows the card for room `name` in act `act` (0-5). `kicker` overrides the line over the name
 * (an Endless floor's number). Returns the card's element, which removes itself.
 */
export function showRoomCard(name, { act = 0, kicker = null, calm = false } = {}) {
  hideRoomCard();
  const a = Math.max(0, Math.min(ACT_TITLES.length - 1, act | 0));
  const card = document.createElement('div');
  card.className = `room-card${calm ? ' still' : ''}`;
  card.style.setProperty('--ink', ACT_INK[a]);
  card.setAttribute('aria-hidden', 'true');
  card.innerHTML = `
    <svg class="sketch" viewBox="0 0 48 48" aria-hidden="true"><path pathLength="1" d="${SKETCH[a]}" /></svg>
    <div class="words">
      <span class="kicker">${esc(kicker ?? `Act ${ROMAN[a]} · ${ACT_TITLES[a]}`)}</span>
      <strong>${esc(name)}</strong>
      <i class="stroke"></i>
    </div>`;
  document.body.append(card);
  // Just under the turn order and the folded Controls (a phone's are taller and lower).
  const below = ['#initiative', '#round-mark', '#help']
    .map((q) => document.querySelector(q)?.getBoundingClientRect())
    .filter((r) => r?.height && r.height < 90 && r.top < innerHeight * 0.4)
    .reduce((y, r) => Math.max(y, r.bottom), 0);
  // The round's ribbon may not hang there yet: leave it room.
  const ribbon = document.querySelector('#round-mark');
  if (below) card.style.top = `${Math.round(below + (ribbon && !ribbon.hidden ? 18 : 48))}px`;
  shown = card;
  setTimeout(() => card.classList.add('out'), HOLD);
  setTimeout(() => {
    card.remove();
    if (shown === card) shown = null;
  }, HOLD + 800);
  return card;
}
