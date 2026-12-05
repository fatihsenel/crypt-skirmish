// The daily spike check: was a room (or the game as a whole) lost far more often yesterday (UTC)
// than in the 28 days before? It reads the Workers' /days (both sites, summed) and fails (exit 1)
// on a spike, so the GitHub Actions run (.github/workflows/spike-check.yml) fails and GitHub
// emails about it: a change that made a room too hard shows the day after. A spike needs
// SPIKE_MIN fights yesterday and TUNE_MIN in the month before, a loss rate SPIKE_GAP above that
// month's, and the low end of its 90% Wilson interval above it too.
// Keys: LOSS_READ_KEY, from the environment, and ITCH_READ_KEY for the itch.io build's Worker.

import { fileURLToPath } from 'node:url';
import { WORKERS, TUNE_MIN, lowest, roomName, pct } from '../src/tallies.js';

const DAY = 86_400_000;
const BEFORE = 28; // days compared with
export const SPIKE_MIN = 10; // fights yesterday
export const SPIKE_GAP = 0.2; // how far above the month's loss rate

/**
 * The spikes on `day` in /days rows: [{ room ('' for every room), lost, fights, rate, before,
 * beforeFights }], the highest rate first.
 */
export function spikes(rows, day) {
  const end = Date.parse(`${day}T00:00:00Z`);
  const from = new Date(end - BEFORE * DAY).toISOString().slice(0, 10);
  const tally = new Map(); // room → { won, lost, bWon, bLost }
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || !Number.isFinite(r.n) || (r.event !== 'fight-won' && r.event !== 'fight-lost')) continue;
    const room = r.prop === 'room' ? r.value : r.prop === '' ? '' : null;
    if (room == null || typeof r.day !== 'string' || r.day < from || r.day > day) continue;
    const t = tally.get(room) ?? { won: 0, lost: 0, bWon: 0, bLost: 0 };
    const won = r.event === 'fight-won';
    if (r.day === day) t[won ? 'won' : 'lost'] += r.n;
    else t[won ? 'bWon' : 'bLost'] += r.n;
    tally.set(room, t);
  }
  const out = [];
  for (const [room, t] of tally) {
    const fights = t.won + t.lost;
    const beforeFights = t.bWon + t.bLost;
    if (fights < SPIKE_MIN || beforeFights < TUNE_MIN) continue;
    const rate = t.lost / fights;
    const before = t.bLost / beforeFights;
    if (rate - before >= SPIKE_GAP && lowest(t.lost, fights) > before) out.push({ room, lost: t.lost, fights, rate, before, beforeFights });
  }
  return out.sort((a, b) => b.rate - a.rate);
}

/** One Worker's /days for the last 30 days, or { error }. */
async function daysOf({ fetch, api, key }) {
  const res = await fetch(`${api}/days?days=${BEFORE + 2}`, { headers: { Authorization: `Bearer ${key}` } }).catch(() => null);
  if (!res?.ok) return { error: res ? `the Worker refused the read key (${res.status}).` : 'couldn’t reach the Worker.' };
  return { days: (await res.json()).days ?? [] };
}

/** { day, spikes } for the UTC day before `now`, both sites summed, or { day, error }. */
export async function spikeCheck({ fetch, key, itchKey = null, now = Date.now() }) {
  const day = new Date(now - DAY).toISOString().slice(0, 10);
  if (!key) return { day, error: 'No read key (LOSS_READ_KEY).' };
  const pages = await daysOf({ fetch, api: WORKERS.pages, key });
  if (pages.error) return { day, error: pages.error[0].toUpperCase() + pages.error.slice(1) };
  let rows = pages.days;
  if (itchKey) {
    const itch = await daysOf({ fetch, api: WORKERS.itch, key: itchKey });
    if (itch.error) return { day, error: `itch.io: ${itch.error}` };
    rows = [...rows, ...itch.days];
  }
  return { day, spikes: spikes(rows, day) };
}

// node scripts/spike-check.mjs
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { day, spikes: found, error } = await spikeCheck({ fetch, key: process.env.LOSS_READ_KEY || null, itchKey: process.env.ITCH_READ_KEY || null });
  if (error) {
    console.log(error);
    process.exit(1);
  }
  for (const s of found) {
    console.log(`${s.room ? roomName(s.room) : 'Every room'}: ${s.lost} of ${s.fights} fights lost on ${day} (${pct(s.lost, s.fights)}), against ${Math.round(s.before * 100)}% of ${s.beforeFights} in the ${BEFORE} days before.`);
  }
  if (found.length) {
    console.log('See https://fatihsenel.github.io/crypt-skirmish/?losses (Losses over time).');
    process.exit(1);
  }
  console.log(`No loss spike on ${day}.`);
}
