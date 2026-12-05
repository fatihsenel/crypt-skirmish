// The loss-replay Worker's event tallies (/tallies: { event, prop, value, n } rows, an event's
// total where prop is '') read into the numbers the weekly digest (scripts/digest.mjs) and the
// ?losses page's Play stats show. Pure: no DOM, no network.

import { NODES } from './game/campaign.js';
import { levelById } from './game/maps.js';

/**
 * The two loss-replay Workers the scripts read (the digest, the crash check): GitHub Pages' and
 * the itch.io build's, each with its own read key. The game itself picks one through
 * `LOSS_API` in stats.js, which the scripts can't import (import.meta.env is Vite's).
 */
export const WORKERS = {
  pages: 'https://crypt-skirmish-losses.fatih-senel.workers.dev',
  itch: 'https://crypt-skirmish-itch.fatih-senel.workers.dev',
};
export const SITE_NAMES = { pages: 'GitHub Pages', itch: 'itch.io' };
/** Umami's websites for the game (stats.js's WEBSITE and ITCH_WEBSITE): GitHub Pages', and
 * itch.io's since December 2026 (its visits before that are in GitHub Pages'). */
export const UMAMI_WEBSITES = { pages: '90fc36a8-7d1b-4488-bbcd-2cba1311156d', itch: '86178c23-f5e3-4976-964f-5461d2161589' };

export const WORST_MIN = 5; // fights in a room before its loss rate counts
export const roomName = (id) => (NODES[id]?.level ? levelById(NODES[id].level).name : id);
export const pct = (n, of) => `${Math.round((100 * n) / of)}%`;
export const sum = (obj) => Object.values(obj).reduce((n, k) => n + k, 0);
const byMost = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]);
/** "safari 5, chrome 1", the most first. */
export const ranked = (obj) => byMost(obj).map(([k, n]) => `${k} ${n}`).join(', ');
/** "touch 70%, mouse 30%", the most first. */
export const shares = (obj) => { const all = sum(obj); return byMost(obj).map(([k, n]) => `${k} ${pct(n, all)}`).join(', '); };

/** "41 (+12)": a count and its change from the period before; just "41" with nothing to compare. */
export const withChange = (n, before) => (before == null ? String(n) : `${n} (${n >= before ? '+' : '−'}${Math.abs(n - before)})`);

export const TUNE_MIN = 20; // fights in a room, and in the rest, before it can be flagged
const TUNE_GAP = 0.15; // how far above the rest a room's rate must be
const Z = 1.645; // a 90% confidence interval

/** The lower end of the Wilson interval for k of n: what the rate is at least, most likely. */
export const lowest = (k, n) => {
  const p = k / n; const z2 = Z * Z;
  return (p + z2 / (2 * n) - Z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
};

/**
 * The rooms to tune among readTallies' `rooms`: [{ id, why, rate, rest, fights }], `why` 'hard'
 * when its fights are lost clearly more often than the rest's (at least TUNE_GAP more, and its
 * interval's lower end above them), 'left' when players leave it half-way that much more often;
 * the hard ones first, the highest rate first. A room needs TUNE_MIN fights, and so do the rest.
 */
export function toTune(rooms) {
  const out = [];
  const all = rooms.reduce((t, r) => ({ won: t.won + r.won, lost: t.lost + r.lost, left: t.left + r.left }), { won: 0, lost: 0, left: 0 });
  for (const r of rooms) {
    const n = r.won + r.lost; const m = n + r.left;
    const restN = all.won + all.lost - n; const restM = restN + all.left - r.left;
    const rest = restN && (all.lost - r.lost) / restN;
    if (n >= TUNE_MIN && restN >= TUNE_MIN && r.lost / n - rest >= TUNE_GAP && lowest(r.lost, n) > rest) {
      out.push({ id: r.id, why: 'hard', rate: r.lost / n, rest, fights: n });
      continue;
    }
    const restLeft = restM && (all.left - r.left) / restM;
    if (m >= TUNE_MIN && restM >= TUNE_MIN && r.left / m - restLeft >= TUNE_GAP && lowest(r.left, m) > restLeft) {
      out.push({ id: r.id, why: 'left', rate: r.left / m, rest: restLeft, fights: m });
    }
  }
  return out.sort((a, b) => (a.why === b.why ? b.rate - a.rate : a.why === 'hard' ? -1 : 1));
}

/**
 * The tallies as numbers: `count(event)`, `values(event, prop)` ({ value: n }), each room's
 * fights ({ id, won, lost, left, rate }, the highest loss rate first), the worst room once it
 * has WORST_MIN fights, the input used in fights, the frame-rate bands and the visits from
 * browsers that played before, the falls into chasms ({ heroes, foes }) and the rooms to tune
 * (`tune`, toTune's) and the comebacks (`comebacks`). With `wider` (the same days plus as many before them, e.g. 14 for
 * 7), `change(event)` gives a count with its change from the period before ("41 (+12)").
 */
export function readTallies(rows, wider) {
  const totals = {}; const props = {};
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || typeof r.event !== 'string' || !Number.isFinite(r.n)) continue;
    if (!r.prop) totals[r.event] = (totals[r.event] ?? 0) + r.n;
    else { const p = (props[`${r.event}:${r.prop}`] ??= {}); p[r.value] = (p[r.value] ?? 0) + r.n; }
  }
  const count = (event) => totals[event] ?? 0;
  const values = (event, prop) => props[`${event}:${prop}`] ?? {};
  const [won, lost, left] = ['fight-won', 'fight-lost', 'fight-left'].map((e) => values(e, 'room'));
  const rooms = [...new Set([...Object.keys(won), ...Object.keys(lost), ...Object.keys(left)])].map((id) => {
    const w = won[id] ?? 0; const l = lost[id] ?? 0;
    return { id, won: w, lost: l, left: left[id] ?? 0, rate: w + l ? l / (w + l) : 0 };
  }).sort((a, b) => b.rate - a.rate || b.lost - a.lost);
  const inputs = {};
  for (const e of ['fight-won', 'fight-lost', 'fight-left']) for (const [k, n] of Object.entries(values(e, 'input'))) inputs[k] = (inputs[k] ?? 0) + n;
  // Falls into chasms, summed over every fight that ended or was left (each value is how many fell).
  const fallen = (prop) => ['fight-won', 'fight-lost', 'fight-left']
    .reduce((n, e) => n + Object.entries(values(e, prop)).reduce((m, [k, c]) => m + (Number(k) || 0) * c, 0), 0);
  const falls = { heroes: fallen('heroesFell'), foes: fallen('foesFell') };
  const tumbles = { heroes: fallen('heroesTumbled'), foes: fallen('foesTumbled') };
  const all = wider ? readTallies(wider) : null;
  const change = (event) => withChange(count(event), all ? all.count(event) - count(event) : null);
  return {
    count, values, rooms, inputs, change, falls, tumbles, perf: values('perf', 'fps'),
    returning: values('visit', 'returning').true ?? 0,
    worst: rooms.find((r) => r.won + r.lost >= WORST_MIN) ?? null,
    tune: toTune(rooms),
    comebacks: comebacks(values('fight-won', 'attempt'), values('fight-lost', 'attempt')),
  };
}

/**
 * Campaign fights by attempt at the room (the `attempt` property): the first goes and those
 * won, the first goes lost, the second goes (`retried`: rooms tried again after a loss) and every
 * later go (`again`) with those won. Null before any fight carried an attempt.
 */
function comebacks(won, lost) {
  if (!sum(won) && !sum(lost)) return null;
  const at = (v, k) => v[k] ?? 0;
  const later = (v) => sum(v) - at(v, '1');
  return {
    lostFirst: at(lost, '1'), retried: at(won, '2') + at(lost, '2'), again: later(won) + later(lost), againWon: later(won),
    first: at(won, '1') + at(lost, '1'), firstWon: at(won, '1'),
  };
}

/** comebacks in a sentence, '' without them. */
export function comebackText(c) {
  if (!c) return '';
  if (!c.lostFirst && !c.again) return 'No room lost at the first go yet.';
  const p = (a, b) => `${b ? Math.round((100 * Math.min(a, b)) / b) : 0}%`;
  return `${p(c.retried, c.lostFirst || c.retried)} of rooms lost at the first go were tried again; later goes won ${p(c.againWon, c.again)} (${c.again} fights), first goes ${p(c.firstWon, c.first)}.`;
}
