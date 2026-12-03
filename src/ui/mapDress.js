/**
 * The camp's map, dressed by act: each act's stretch of the parchment wears its ground along the
 * top and bottom edges (moss for the crypt, roots for the catacombs, cobwebs for the nest, sand
 * for the sunken halls, embers for the bridge, frost for the Frozen Deep), and every cleared room
 * gets a small inked stamp beside it: a flame where fire burned, a chest where loot was found,
 * else a skull (a crowned one for a boss). Drawn only, from fixed seeds, so a redraw looks the
 * same. Like the party's token (mapToken.js) it watches #camp-map and puts itself back after
 * each redraw. Loaded with the game (main.js), off the title's budget.
 */
import { NODES } from '../game/campaign.js';
import { levelById } from '../game/maps.js';
import { actFor } from '../render/mood.js';

const H = 248; // the map's height (camp.js `mapSvg`)
const KINDS = ['moss', 'roots', 'webs', 'sand', 'embers', 'frost'];

const rng = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

/** The x-span of each act on the map, from its rooms' columns: [{ act, x0, x1 }]. */
function spans(svg) {
  const cols = new Map(); // x -> act
  for (const g of svg.querySelectorAll('.node')) {
    const id = g.dataset.node;
    const m = /translate\(([-\d.]+)/.exec(g.getAttribute('transform') ?? '');
    if (!m || !NODES[id]) continue;
    const x = +m[1];
    if (NODES[id].kind === 'fight' && !cols.has(x)) cols.set(x, actFor(id));
  }
  const xs = [...cols.keys()].sort((a, b) => a - b);
  const out = [];
  for (const x of xs) {
    const act = cols.get(x);
    const last = out[out.length - 1];
    if (last?.act === act) last.x1 = x;
    else out.push({ act, x0: x, x1: x });
  }
  // Each act's stretch runs halfway to its neighbours', and the ends to the map's edges.
  const w = +(svg.getAttribute('viewBox')?.split(' ')[2] ?? 0);
  return out.map((s, i) => ({
    act: s.act,
    x0: i ? (out[i - 1].x1 + s.x0) / 2 : 0,
    x1: i < out.length - 1 ? (s.x1 + out[i + 1].x0) / 2 : w,
  }));
}

/** One edge's dressing for `kind` between x0 and x1, along the top (`top`) or the bottom. */
function edge(kind, x0, x1, top, r) {
  const y = (d) => (top ? d : H - d); // d: how far in from the edge
  const out = [];
  const n = Math.max(3, Math.round((x1 - x0) / 18));
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + r()) / n) * (x1 - x0);
    const reach = 3 + r() * 11;
    if (kind === 'moss') {
      out.push(`<ellipse cx="${x.toFixed(1)}" cy="${y(reach / 3).toFixed(1)}" rx="${(5 + r() * 9).toFixed(1)}" ry="${(reach / 1.6).toFixed(1)}" />`);
      if (r() < 0.6) out.push(`<circle cx="${(x + (r() - 0.5) * 14).toFixed(1)}" cy="${y(reach + r() * 4).toFixed(1)}" r="${(1 + r() * 1.6).toFixed(1)}" />`);
    } else if (kind === 'roots') {
      let px = x;
      let d = 0;
      let path = `M${px.toFixed(1)} ${y(0)}`;
      for (let k = 0; k < 4; k++) {
        px += (r() - 0.5) * 10;
        d += 3 + r() * 5;
        path += ` L${px.toFixed(1)} ${y(d).toFixed(1)}`;
      }
      out.push(`<path d="${path}" />`);
    } else if (kind === 'webs') {
      if (r() < 0.5) continue;
      const s = 9 + r() * 9;
      const dir = r() < 0.5 ? -1 : 1;
      const lines = [0.2, 0.55, 0.9].map((t) => `M${x} ${y(0)} L${(x + dir * s * Math.cos(t * 1.4)).toFixed(1)} ${y(s * Math.sin(t * 1.4)).toFixed(1)}`);
      const arcs = [0.4, 0.75].map((f) => `M${(x + dir * s * f).toFixed(1)} ${y(0)} Q${(x + dir * s * f * 0.75).toFixed(1)} ${y(s * f * 0.45).toFixed(1)} ${(x + dir * s * f * Math.cos(1.26)).toFixed(1)} ${y(s * f * Math.sin(1.26)).toFixed(1)}`);
      out.push(`<path d="${[...lines, ...arcs].join(' ')}" />`);
    } else if (kind === 'sand') {
      const w = 12 + r() * 18;
      out.push(`<path d="M${(x - w).toFixed(1)} ${y(0)} Q${x.toFixed(1)} ${y(reach * 1.3).toFixed(1)} ${(x + w).toFixed(1)} ${y(0)} Z" />`);
      for (let k = 0; k < 3; k++) out.push(`<circle class="grain" cx="${(x + (r() - 0.5) * w * 2).toFixed(1)}" cy="${y(reach + 2 + r() * 6).toFixed(1)}" r="0.8" />`);
    } else if (kind === 'embers') {
      out.push(`<ellipse class="ash" cx="${x.toFixed(1)}" cy="${y(reach / 4).toFixed(1)}" rx="${(6 + r() * 10).toFixed(1)}" ry="${(reach / 2).toFixed(1)}" />`);
      if (r() < 0.55) out.push(`<circle class="spark" cx="${(x + (r() - 0.5) * 12).toFixed(1)}" cy="${y(4 + r() * 12).toFixed(1)}" r="${(0.8 + r() * 1.1).toFixed(1)}" style="--d:${(r() * 3).toFixed(2)}s" />`);
    } else if (kind === 'frost') {
      const len = 5 + r() * 9;
      const a = (r() - 0.5) * 0.9;
      const ex = x + Math.sin(a) * len;
      const ey = y(Math.cos(a) * len);
      const b = len * 0.45;
      out.push(`<path d="M${x.toFixed(1)} ${y(0)} L${ex.toFixed(1)} ${ey.toFixed(1)} M${((x + ex) / 2).toFixed(1)} ${((y(0) + ey) / 2).toFixed(1)} l${(b * 0.7).toFixed(1)} ${(top ? b * 0.5 : -b * 0.5).toFixed(1)} M${((x + ex) / 2).toFixed(1)} ${((y(0) + ey) / 2).toFixed(1)} l${(-b * 0.7).toFixed(1)} ${(top ? b * 0.5 : -b * 0.5).toFixed(1)}" />`);
    }
  }
  return out.join('');
}

/** The stamp beside a cleared room: what that room was remembered for. */
function stampOf(id) {
  const node = NODES[id];
  const level = levelById(node?.level);
  if (!level) return null;
  if (level.blaze || level.rows?.some((row) => row.includes('*'))) return 'flame';
  if (node.boss) return 'crown';
  if (level.loot?.length) return 'chest';
  return 'skull';
}

const STAMPS = {
  skull: '<path d="M0 -5.5 C-4 -5.5 -5 -2.5 -5 -0.5 C-5 1.5 -3.5 2 -3.5 3.2 L3.5 3.2 C3.5 2 5 1.5 5 -0.5 C5 -2.5 4 -5.5 0 -5.5 Z M-2 3.2 V5 M0 3.2 V5 M2 3.2 V5" /><circle class="hole" cx="-1.9" cy="-0.6" r="1.2" /><circle class="hole" cx="1.9" cy="-0.6" r="1.2" />',
  crown: '<path d="M-5.5 3 L-5.5 -3.5 L-2.7 -0.5 L0 -5 L2.7 -0.5 L5.5 -3.5 L5.5 3 Z" /><path d="M-5.5 5 H5.5" />',
  chest: '<path d="M-5.5 -1 H5.5 V4.5 H-5.5 Z M-5.5 -1 C-5.5 -4.5 5.5 -4.5 5.5 -1 M-1 0 H1 V2 H-1 Z" />',
  flame: '<path d="M0 5 C-4 5 -5 1.5 -3 -1 C-2.5 0.5 -1.5 1 -1.2 0.4 C-2 -2.5 0 -4.5 0.5 -6 C1.5 -3.5 4.5 -2 4 1.5 C3.7 3.8 2 5 0 5 Z" />',
};

function dress(map) {
  const svg = map.querySelector('svg');
  if (!svg || svg.querySelector('.map-dress')) return;
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('class', 'map-dress');
  g.setAttribute('aria-hidden', 'true');
  g.innerHTML = spans(svg).map(({ act, x0, x1 }) => {
    const kind = KINDS[act] ?? 'moss';
    const r = rng(1013 + act * 389);
    return `<g class="act-edge ${kind}">${edge(kind, x0, x1, true, r)}${edge(kind, x0, x1, false, r)}</g>`;
  }).join('');
  svg.insertBefore(g, svg.firstChild); // under the paths and the rooms
  for (const node of svg.querySelectorAll('.node.cleared')) {
    const kind = stampOf(node.dataset.node);
    if (!kind || node.querySelector('.stamp')) continue;
    const s = document.createElementNS(ns, 'g');
    s.setAttribute('class', `stamp ${kind}`);
    s.setAttribute('transform', `translate(${node.classList.contains('boss') ? 27 : 24} 12) rotate(${((node.dataset.node.length * 37) % 24) - 12}) scale(1.2)`);
    s.innerHTML = `<circle class="ring" r="9" />${STAMPS[kind]}`;
    node.appendChild(s);
  }
}

/** Watches the camp's map for redraws. */
export function watchMapDress() {
  const map = document.querySelector('#camp-map');
  if (!map) return;
  new MutationObserver(() => dress(map)).observe(map, { childList: true });
  dress(map);
}
