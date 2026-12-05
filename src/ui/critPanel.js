/**
 * A critical hit as a comic panel: for a moment the screen cuts to a slanted strip of inked paper,
 * the attacker lunging in from one side and the target reeling on the other, both in hard black
 * outline over halftone dots, speed lines bursting from the middle and a brushed "CRIT!" with the
 * damage. Then it snaps back. Drawn only (pointer-events none, hidden from screen readers, who hear
 * the log). Not under reduced motion, and at most one every `GAP` ms so a flurry stays readable.
 * Its styles are styles/flourish.css, loaded with the game.
 */
import { unitIcon } from './icons.js';

const SHOW = 1600; // ms on screen, its CSS animation's length: about 1.3 s held, long enough to read
const GAP = 2400;
let last = 0;
let shown = null;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const hex = (c) => `#${(c ?? 0x777777).toString(16).padStart(6, '0')}`;

function face(u, pic, side) {
  const inner = pic ? `<img src="${pic}" alt="" draggable="false">` : `<span class="ico">${unitIcon(u)}</span>`;
  return `<figure class="cp-who ${side}" style="--c:${hex(u.color)}">${inner}<figcaption>${esc(u.name)}</figcaption></figure>`;
}

/**
 * Shows the panel for `attacker`'s crit on `target` for `damage`. `portrait(u)` gives a figure's
 * picture (hud.portrait) or nothing, then its icon is used. Returns the element, or null when skipped.
 */
export function critPanel({ attacker, target, damage, portrait, calm = false }) {
  const now = performance.now();
  if (calm || now - last < GAP || !attacker || !target) return null;
  last = now;
  shown?.remove();
  const el = document.createElement('div');
  el.className = `crit-panel${attacker.team === 'heroes' ? ' ours' : ' theirs'}`;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `
    <div class="cp-band">
      <i class="cp-dots"></i><i class="cp-lines"></i>
      ${face(attacker, portrait?.(attacker), 'a')}
      <div class="cp-word"><b>CRIT!</b>${damage ? `<span>−${damage | 0}</span>` : ''}</div>
      ${face(target, portrait?.(target), 't')}
    </div>`;
  document.body.append(el);
  shown = el;
  setTimeout(() => {
    el.remove();
    if (shown === el) shown = null;
  }, SHOW + 40);
  return el;
}
