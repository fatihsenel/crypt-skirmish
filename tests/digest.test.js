import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { buildDigest, readKeys } from '../scripts/digest.mjs';
import { readFileSync } from 'node:fs';
import { WORKERS, UMAMI_WEBSITES } from '../src/tallies.js';
import { WEBSITE, ITCH_WEBSITE, LOSS_API } from '../src/stats.js';

const NOW = Date.UTC(2026, 10, 23, 9); // Monday 23 Nov 2026, 09:00 UTC

/** Rows as the Worker's /tallies gives them: an event's total, then one row a property value. */
function rows(spec) {
  const out = [];
  for (const [event, total, props = {}] of spec) {
    out.push({ event, prop: '', value: '', n: total });
    for (const [prop, values] of Object.entries(props)) for (const [value, n] of Object.entries(values)) out.push({ event, prop, value, n });
  }
  return out;
}

const WEEK = rows([
  ['visit', 180, { returning: { true: 70, false: 110 } }],
  ['run-start', 40], ['run-continue', 25], ['campaign-won', 3], ['daily-start', 30],
  ['fight-won', 29, { room: { crypt: 18, throne: 11 }, input: { touch: 20, mouse: 9 } }],
  ['fight-lost', 12, { room: { throne: 9, crypt: 2, well: 1 }, input: { touch: 8, keys: 4 } }],
  ['fight-left', 3, { room: { throne: 3 }, input: { touch: 3 } }],
  ['error', 6, { browser: { safari: 5, chrome: 1 }, at: { 'main-CahFguWJ.js:2:5847': 6 } }],
  ['perf', 40, { fps: { '50+': 30, 'under 30': 10 } }],
]);

// The 14 days: this week plus the week before (150 visits, 30 runs, 20 won, 15 lost, 2 crashes).
const FORTNIGHT = [...WEEK, ...rows([['visit', 150], ['run-start', 30], ['fight-won', 20], ['fight-lost', 15], ['error', 2]])];

/** A stand-in for the Worker: answers by path, and records each call. */
function fakeFetch({ ok = true, tallies = WEEK, before = FORTNIGHT, umami = true } = {}) {
  const calls = [];
  const fetch = async (url, { headers } = {}) => {
    const u = new URL(url);
    calls.push({ url: u, auth: headers?.Authorization, umamiKey: headers?.['x-umami-api-key'] });
    if (!ok) return { ok: false, status: 401, json: async () => ({}) };
    if (u.host === 'api.umami.is') {
      if (umami !== true) return { ok: false, status: umami, json: async () => ({}) };
      if (headers?.['x-umami-api-key'] !== 'u-key') return { ok: false, status: 401, json: async () => ({}) };
      // The itch.io build's own Umami website: a smaller week, with itch.io as its referrer.
      const itch = u.pathname.includes(`/${UMAMI_WEBSITES.itch}/`);
      const umamiBody = u.pathname.endsWith('/stats') ? (itch ? { pageviews: 50, visitors: 30, visits: 40 } : { pageviews: 200, visitors: { value: 120, prev: 90 }, visits: 150 })
        : u.pathname.endsWith('/metrics') ? (itch ? [{ x: 'itch.io', y: 25 }] : [{ x: '', y: 60 }, { x: 'reddit.com', y: 40 }]) : null;
      return { ok: true, status: 200, json: async () => umamiBody };
    }
    const body = u.pathname === '/tallies' ? { tallies: u.searchParams.get('days') === '14' ? before : tallies }
      : u.pathname === '/summary' ? { rooms: [{ room: 'throne', difficulty: 'hard', week: 5, month: 9 }, { room: 'crypt', difficulty: 'normal', week: 2, month: 2 }] }
        : null;
    return body ? { ok: true, status: 200, json: async () => body } : { ok: false, status: 404, json: async () => ({}) };
  };
  return { fetch, calls };
}

describe('the weekly digest', () => {
  it('sums up the week from the Worker: visits, runs, fights by room, crashes, play and losses', async () => {
    const { fetch, calls } = fakeFetch();
    const text = await buildDigest({ fetch, keys: { losses: 'l-key' }, now: NOW });
    expect(text).toMatch(/^# Crypt Skirmish: the week to 23 Nov 2026/);
    expect(text).toContain('In brackets: the change from the week before.');
    expect(text).toContain('180 (+30) visits, 70 from players who had played before.');
    expect(text).toContain('40 (+10) runs started, 25 (+25) continued, 3 (+3) campaigns won, 30 (+30) dailies started.');
    expect(text).toContain('41 fights ended: 29 (+9) won, 12 (−3) lost; 3 (+3) left half-way.');
    // Rooms by loss rate, the worst first; a room with fewer than 5 fights is listed but not named worst.
    expect(text).toContain('| The Weeping Throne | 11 | 9 | 3 | 45% |');
    expect(text.indexOf('The Weeping Throne |')).toBeLessThan(text.indexOf('The Crypt Door |'));
    expect(text).toContain('Worst room: The Weeping Throne, 9 of 20 fights lost (45%).');
    expect(text).toContain('6 (+4) crashes: safari 5, chrome 1. Where: main-CahFguWJ.js:2:5847 6.');
    expect(text).toContain('Input: touch 70%, mouse 20%, keys 9%.');
    expect(text).toContain('Frame rate: 50+ 75%, under 30 25% (40 visits).');
    expect(text).toContain('7 losses stored, most in The Weeping Throne (5).');
    // Two calls, both with the read key; the tallies cover 7 days.
    expect(calls.map((c) => `${c.url.pathname}${c.url.search}`)).toEqual(['/tallies?days=7', '/tallies?days=14', '/summary']); // no Umami key: no Umami calls
    expect(text).not.toContain('Umami');
    expect(calls.every((c) => c.auth === 'Bearer l-key')).toBe(true);
  });

  it('names the rooms to tune, too hard or often left', async () => {
    expect(await buildDigest({ fetch: fakeFetch().fetch, keys: { losses: 'l-key' }, now: NOW })).toContain('To tune: The Weeping Throne, too hard: 45% of 20 fights lost, the rest 14%.');
    const busy = [
      ['fight-won', 'cistern', 20], ['fight-lost', 'cistern', 30], ['fight-won', 'crypt', 80], ['fight-lost', 'crypt', 20],
      ['fight-won', 'catacombs', 30], ['fight-left', 'catacombs', 30],
    ].flatMap(([event, value, n]) => [{ event, prop: 'room', value, n }, { event, prop: '', value: '', n }]);
    const text = await buildDigest({ fetch: fakeFetch({ tallies: busy }).fetch, keys: { losses: 'l-key' }, now: NOW });
    expect(text).toContain('To tune: The Cistern Stair, too hard: 60% of 50 fights lost, the rest 15%.');
    expect(text).toContain('To tune: The Catacombs, often left: left half-way in 50% of 60 fights, the rest 0%.');
  });

  it('says how the comebacks went', async () => {
    const tallies = [
      { event: 'fight-lost', prop: 'attempt', value: '1', n: 4 }, { event: 'fight-won', prop: 'attempt', value: '1', n: 6 },
      { event: 'fight-won', prop: 'attempt', value: '2', n: 3 },
      { event: 'fight-lost', prop: '', value: '', n: 4 }, { event: 'fight-won', prop: '', value: '', n: 9 },
    ];
    const text = await buildDigest({ fetch: fakeFetch({ tallies }).fetch, keys: { losses: 'l-key' }, now: NOW });
    expect(text).toContain('Comebacks (campaign rooms): 75% of rooms lost at the first go were tried again; later goes won 100% (3 fights), first goes 60%.');
  });

  it('adds Umami’s visitors, page views and referrers when its key is set', async () => {
    const { fetch, calls } = fakeFetch();
    const text = await buildDigest({ fetch, keys: { losses: 'l-key', umami: 'u-key' }, now: NOW });
    expect(text).toContain('## Visitors (Umami)');
    expect(text).toContain('150 visitors, 190 visits, 250 page views.'); // both websites
    expect(text).toContain('Came from: (direct) 60, reddit.com 40, itch.io 25.');
    const umami = calls.filter((c) => c.url.host === 'api.umami.is');
    expect(umami.every((c) => c.umamiKey === 'u-key' && !c.auth)).toBe(true); // its own key, never the read key
    const sites = new Set(umami.map((c) => c.url.pathname.split('/')[3]));
    expect([...sites].sort()).toEqual(['86178c23-f5e3-4976-964f-5461d2161589', '90fc36a8-7d1b-4488-bbcd-2cba1311156d']);
    expect(umami.every((c) => Number(c.url.searchParams.get('endAt')) === NOW && Number(c.url.searchParams.get('startAt')) === NOW - 7 * 86_400_000)).toBe(true);
    // Umami alone, without the Worker's key; and a refused Umami key is said.
    const alone = await buildDigest({ fetch, keys: { losses: null, umami: 'u-key' }, now: NOW });
    expect(alone).toContain('No read key (LOSS_READ_KEY)');
    expect(alone).toContain('150 visitors');
    const refused = await buildDigest({ fetch: fakeFetch({ umami: 401 }).fetch, keys: { losses: 'l-key', umami: 'u-key' }, now: NOW });
    expect(refused).toContain('Umami refused the key (401): left out.');
    expect(refused).toContain('7 losses stored');
  });

  it('says what it could not read', async () => {
    expect(await buildDigest({ fetch: fakeFetch().fetch, keys: { losses: null }, now: NOW })).toContain('No read key (LOSS_READ_KEY)');
    const refused = await buildDigest({ fetch: fakeFetch({ ok: false }).fetch, keys: { losses: 'l' }, now: NOW });
    expect(refused).toContain('The Worker refused the read key (401): play stats left out.');
    expect(refused).toContain('The Worker refused the read key (401).');
    const offline = await buildDigest({ fetch: async () => { throw new Error('offline'); }, keys: { losses: 'l' }, now: NOW });
    expect(offline).toContain('Couldn’t reach the Worker');
  });

  it('says so when nothing happened', async () => {
    const empty = async (url) => {
      const body = new URL(url).pathname === '/summary' ? { rooms: [] } : { tallies: [] };
      return { ok: true, status: 200, json: async () => body };
    };
    const text = await buildDigest({ fetch: empty, keys: { losses: 'l' }, now: NOW });
    expect(text).toContain('0 (+0) visits, 0 from players who had played before.');
    expect(text).toContain('No crashes.');
    expect(text).toContain('No fights ended this week.');
    expect(text).toContain('Nothing recorded yet.');
    expect(text).toContain('No losses stored.');
  });

  it('reads the keys from the environment only', () => {
    expect(readKeys({ LOSS_READ_KEY: 'a', ITCH_READ_KEY: 'i', UMAMI_API_KEY: 'b' })).toEqual({ losses: 'a', itch: 'i', umami: 'b' });
    expect(readKeys({ LOSS_READ_KEY: '', ITCH_READ_KEY: '', UMAMI_API_KEY: '' })).toEqual({ losses: null, itch: null, umami: null });
    expect(readKeys({})).toEqual({ losses: null, itch: null, umami: null });
  });

  it('adds the itch.io Worker: every number for both sites, then a table by site', async () => {
    const ITCH_WEEK = rows([
      ['visit', 20, { returning: { true: 5 } }], ['run-start', 10], ['campaign-won', 1],
      ['fight-won', 6, { room: { crypt: 6 } }], ['fight-lost', 3, { room: { throne: 3 } }], ['error', 1],
    ]);
    const calls = [];
    const pages = fakeFetch().fetch;
    const fetch = async (url, opts = {}) => {
      const u = new URL(url);
      calls.push({ host: u.host, path: `${u.pathname}${u.search}`, auth: opts.headers?.Authorization });
      if (u.origin !== WORKERS.itch) return pages(url, opts);
      if (opts.headers?.Authorization !== 'Bearer i-key') return { ok: false, status: 401, json: async () => ({}) };
      const body = u.pathname === '/tallies' ? { tallies: u.searchParams.get('days') === '14' ? [...ITCH_WEEK, ...rows([['visit', 8], ['run-start', 4]])] : ITCH_WEEK }
        : { rooms: [{ room: 'throne', week: 3 }] };
      return { ok: true, status: 200, json: async () => body };
    };
    const text = await buildDigest({ fetch, keys: { losses: 'l-key', itch: 'i-key' }, now: NOW });
    // Both sites together: 180 + 20 visits, 12 + 3 losses, 9 + 3 stored losses in the throne room.
    expect(text).toContain('200 (+42) visits, 75 from players who had played before.');
    expect(text).toContain('| The Weeping Throne | 11 | 12 | 3 | 52% |');
    expect(text).toContain('10 losses stored, most in The Weeping Throne (8).');
    expect(text).toContain('## By site');
    expect(text).toContain('| Site | Visits | Runs started | Fights won | Fights lost | Campaigns won | Crashes |');
    expect(text).toContain('| GitHub Pages | 180 (+30) | 40 (+10) | 29 (+9) | 12 (−3) | 3 (+3) | 6 (+4) |');
    expect(text).toContain('| itch.io | 20 (+12) | 10 (+6) | 6 (+6) | 3 (+3) | 1 (+1) | 1 (+1) |');
    // Each Worker gets only its own key.
    expect(calls.filter((c) => `https://${c.host}` === WORKERS.itch).every((c) => c.auth === 'Bearer i-key')).toBe(true);
    expect(calls.filter((c) => `https://${c.host}` === WORKERS.pages).every((c) => c.auth === 'Bearer l-key')).toBe(true);
    // Without its key the digest is as before; with a wrong one it says so and keeps GitHub Pages' numbers.
    expect(await buildDigest({ fetch, keys: { losses: 'l-key' }, now: NOW })).not.toContain('By site');
    const refused = await buildDigest({ fetch, keys: { losses: 'l-key', itch: 'wrong' }, now: NOW });
    expect(refused).toContain('itch.io: the Worker refused the read key (401), so only GitHub Pages is counted.');
    expect(refused).toContain('180 (+30) visits');
  });

  it('splits Umami’s visitors by site', async () => {
    // The GitHub Pages website still holds itch.io's visits from before it had its own.
    const umami = async (url, opts) => {
      const u = new URL(url);
      const itch = u.pathname.includes(`/${UMAMI_WEBSITES.itch}/`);
      if (u.host === 'api.umami.is' && u.searchParams.get('type') === 'hostname') {
        const rows = itch ? [{ x: 'html-classic.itch.zone', y: 20 }] : [{ x: 'fatihsenel.github.io', y: 90 }, { x: 'html-classic.itch.zone', y: 10 }];
        return { ok: true, status: 200, json: async () => rows };
      }
      return fakeFetch().fetch(url, opts);
    };
    const text = await buildDigest({ fetch: umami, keys: { losses: 'l-key', umami: 'u-key' }, now: NOW });
    expect(text).toContain('By site: GitHub Pages 90, itch.io 30.');
  });

  it('keeps GitHub Pages’ visitors when the itch.io website fails', async () => {
    const umami = async (url, opts) => {
      if (new URL(url).pathname.includes(`/${UMAMI_WEBSITES.itch}/`)) return { ok: false, status: 404, json: async () => ({}) };
      return fakeFetch().fetch(url, opts);
    };
    const text = await buildDigest({ fetch: umami, keys: { losses: 'l-key', umami: 'u-key' }, now: NOW });
    expect(text).toContain('120 visitors, 150 visits, 200 page views.');
    expect(text).toContain('itch.io: Umami refused the key (404), so its visitors are left out.');
  });

  it('reads the same Workers and Umami site as the game', () => {
    expect(UMAMI_WEBSITES.pages).toBe(WEBSITE);
    expect(UMAMI_WEBSITES.itch).toBe(ITCH_WEBSITE);
    expect(LOSS_API).toBe(WORKERS.pages);
    expect(readFileSync(new URL('../src/stats.js', import.meta.url), 'utf8')).toContain(`'${WORKERS.itch}'`);
  });

  it('loads under plain Node, where import.meta.env is missing', () => {
    for (const file of ['scripts/digest.mjs', 'scripts/crash-check.mjs']) {
      expect(() => execFileSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(new URL(`../${file}`, import.meta.url).href)})`], { stdio: 'pipe' })).not.toThrow();
    }
  });
});
