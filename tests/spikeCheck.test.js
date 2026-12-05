import { describe, it, expect } from 'vitest';
import { spikes, spikeCheck } from '../scripts/spike-check.mjs';
import { WORKERS } from '../src/tallies.js';

const NOW = Date.UTC(2026, 11, 6, 5, 30); // 6 Dec 2026, 05:30 UTC: yesterday is the 5th
const DAY = 86_400_000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

// /days rows: `won` and `lost` a day for the 28 days before yesterday, and yesterday's own.
function month({ room = 'cistern', won = 8, lost = 2, yWon, yLost, other = true }) {
  const rows = [];
  const add = (day, event, prop, value, n) => n && rows.push({ day, event, prop, value, n });
  for (let i = 2; i <= 29; i++) {
    const day = iso(NOW - i * DAY);
    for (const [r, w, l] of [[room, won, lost], ...(other ? [['crypt', 9, 1]] : [])]) {
      add(day, 'fight-won', 'room', r, w); add(day, 'fight-lost', 'room', r, l);
      add(day, 'fight-won', '', '', w); add(day, 'fight-lost', '', '', l);
    }
  }
  const y = iso(NOW - DAY);
  add(y, 'fight-won', 'room', room, yWon); add(y, 'fight-lost', 'room', room, yLost);
  add(y, 'fight-won', '', '', yWon); add(y, 'fight-lost', '', '', yLost);
  add(iso(NOW), 'fight-lost', 'room', room, 50); // today, still going: left out
  return rows;
}

describe('the daily spike check', () => {
  it('flags a room lost far more often yesterday than in the 28 days before', () => {
    const out = spikes(month({ yWon: 4, yLost: 16 }), '2026-12-05');
    expect(out.map((s) => s.room)).toContain('cistern');
    const s = out.find((x) => x.room === 'cistern');
    expect(s).toMatchObject({ lost: 16, fights: 20, before: 0.2, beforeFights: 280 });
    expect(s.rate).toBeCloseTo(0.8);
  });

  it('leaves a usual day, a small day and a room with little history alone', () => {
    expect(spikes(month({ yWon: 8, yLost: 3 }), '2026-12-05')).toEqual([]); // 27% against 20%
    expect(spikes(month({ yWon: 1, yLost: 5 }), '2026-12-05')).toEqual([]); // 6 fights
    expect(spikes(month({ won: 0, lost: 0, yWon: 2, yLost: 18, other: false }), '2026-12-05')).toEqual([]); // no history
  });

  it('reads both Workers, yesterday against the month, and says when one can’t be read', async () => {
    const calls = [];
    const fetch = async (url, { headers }) => {
      calls.push({ url: new URL(url), auth: headers.Authorization });
      return { ok: true, json: async () => ({ days: url.startsWith(WORKERS.itch) ? [] : month({ yWon: 4, yLost: 16 }) }) };
    };
    const got = await spikeCheck({ fetch, key: 'k', itchKey: 'i', now: NOW });
    expect(got.day).toBe('2026-12-05');
    expect(got.spikes.map((s) => s.room)).toContain('cistern');
    expect(calls.map((c) => [c.url.origin, c.url.pathname, c.url.searchParams.get('days'), c.auth])).toEqual([
      [new URL(WORKERS.pages).origin, '/days', '30', 'Bearer k'],
      [new URL(WORKERS.itch).origin, '/days', '30', 'Bearer i'],
    ]);
    expect((await spikeCheck({ fetch, key: null, now: NOW })).error).toMatch(/No read key/);
    expect((await spikeCheck({ fetch: async () => ({ ok: false, status: 401 }), key: 'k', now: NOW })).error).toMatch(/refused the read key \(401\)/);
  });
});
