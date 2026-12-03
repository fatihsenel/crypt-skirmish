/**
 * The party on the camp's map: a small token with a pennant on the room the party is in, leaning just
 * past its rim along the path to the room chosen next, and walking the line to the new room
 * when the camp opens after a fight. Drawn only: the camp redraws its map on every change
 * (`show` in camp.js), so this watches #camp-map and puts the token back after each redraw.
 * Loaded with the game (main.js), off the title's budget.
 */
const NS = 'http://www.w3.org/2000/svg';
const LEAN = 30; // how far along the chosen path the standard stands: just past the room's rim
const FAR = 260; // further than a step on the map (a new run, a load): placed, not walked

let last = null; // where the token stood after the last redraw

const at = (g) => {
  const m = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(g?.getAttribute('transform') ?? '');
  return m ? { x: +m[1], y: +m[2] } : null;
};

function token() {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'party-token');
  g.setAttribute('aria-hidden', 'true');
  g.innerHTML = `<g class="bob">
    <ellipse class="shade" cx="0.6" cy="7.4" rx="8" ry="2.6" />
    <path class="pole" d="M0 -3 V-23" />
    <path class="pennant" d="M0.6 -22.6 H11.5 L8.6 -19 L11.5 -15.4 H0.6 Z" />
    <circle class="finial" cx="0" cy="-23.6" r="1.5" />
    <circle class="disc" r="7.4" />
    <path class="mark" d="M0 -3.6 L3.6 0 L0 3.6 L-3.6 0 Z" />
  </g>`;
  return g;
}

function place(map) {
  const svg = map.querySelector('svg');
  if (!svg || svg.querySelector('.party-token')) return;
  const here = at(svg.querySelector('.node.here'));
  const next = at(svg.querySelector('.node.selected'));
  // No room yet (a new run): the party waits on the near side of the first room.
  const home = here ?? (next && { x: next.x - 46, y: next.y });
  if (!home) { last = null; return; }
  const d = next && here ? Math.hypot(next.x - home.x, next.y - home.y) : 0;
  const to = d ? { x: home.x + (next.x - home.x) * LEAN / d, y: home.y + (next.y - home.y) * LEAN / d } : home;
  const g = token();
  const put = (p) => { g.style.transform = `translate(${p.x}px, ${p.y}px) scale(1.15)`; };
  const from = last && Math.hypot(last.x - to.x, last.y - to.y) < FAR ? last : to;
  put(from);
  svg.insertBefore(g, svg.querySelector('.node')); // over the paths, under the rooms and their names
  last = to;
  if (from === to) return;
  // Walk the line: to the room the party has come to first, then lean toward the next one.
  const legs = here && Math.hypot(from.x - home.x, from.y - home.y) > 4 && home !== to ? [home, to] : [to];
  const walk = (i, p0) => {
    const p = legs[i];
    const ms = Math.round(Math.min(1300, 320 + Math.hypot(p.x - p0.x, p.y - p0.y) * 7));
    g.style.setProperty('--walk', `${ms}ms`);
    put(p);
    setTimeout(() => (i + 1 < legs.length ? walk(i + 1, p) : g.classList.remove('walking')), ms);
  };
  g.classList.add('walking');
  g.getBoundingClientRect(); // start from where it stood
  requestAnimationFrame(() => walk(0, from));
}

/** Watches the camp's map for redraws. */
export function watchMapToken() {
  const map = document.querySelector('#camp-map');
  if (!map) return;
  new MutationObserver(() => place(map)).observe(map, { childList: true });
  place(map);
}
