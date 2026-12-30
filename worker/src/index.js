// Loss replays: a Cloudflare Worker that keeps the records of fights players lost, so they can
// be watched with the game's own replay (the unlisted ?losses page). Deployed with Wrangler
// from this folder; the records live in a D1 database (schema.sql) for 60 days.
//
// POST /loss     from the deployed game only: { code, room, difficulty, tier, mode, rounds },
//                where code is the fight as a #watch= link carries it (no hero names).
// GET  /losses   with Authorization: Bearer <READ_KEY>: the newest losses, filtered by room,
//                difficulty and mode, `before` an id for the next page, up to `limit` (50).
// GET  /summary  with the key: losses per room and difficulty in the last 7 and 30 days
//                ({ rooms: [{ room, difficulty, week, month }] }), for one `mode` or all.
// POST /event    from the game only: { name, data }, one play-stats event (src/stats.js), added
//                to the day's tallies (day, event, property, value → count). Nothing per player.
// GET  /tallies  with the key: the tallies of the last `days` (7), summed: { tallies: [{ event,
//                prop, value, n }] }; prop '' is the event's own count. scripts/digest.mjs reads it.
// GET  /days     with the key: fights won and lost of the last `days` (30), a day at a time, in
//                all and by room ({ days: [{ day, event, prop, value, n }] }), for ?losses' chart.
// GET  /coop/<CODE>  from the game only: a websocket into that co-op room (room.js, a Durable
//                Object a room), at most 20 a minute from one address (ROOMS).
// Every day at 03:17 UTC, records older than 60 days and tallies older than 400 are deleted.
//
// Against junk: uploads come from the game's page only (Origin), at most 3 a minute from one
// address (the UPLOADS rate limiter, which keeps nothing), each must be a lost fight in the
// room it claims, and no more than DAILY_CAP are stored in a day. Events: from the game's page, at
// most 30 a minute from one address (EVENTS), known events and plain values only, EVENT_CAP a day.

import { CoopRoom, CODE } from './room.js';

export { CoopRoom }; // the co-op rooms' Durable Object class
export const GAME = 'https://fatihsenel.github.io';
/** Where itch.io serves the game's frame: the itch Worker's PLAYERS (wrangler.toml's env.itch). */
export const ITCH = ['https://html-classic.itch.zone', 'https://html.itch.zone'];
/**
 * The pages that play the game, from the Worker's `PLAYERS` var (comma-separated): GitHub Pages
 * for this Worker, itch's frame for the itch one, each with its own database and rooms.
 */
export const playersOf = (env) => (env?.PLAYERS ? String(env.PLAYERS).split(',').map((s) => s.trim()).filter(Boolean) : [GAME]);
/**
 * Pages that may only read, with the read key (the `READERS` var, comma-separated): the itch
 * Worker lets the ?losses page on GitHub Pages read it. Uploads and rooms still need PLAYERS.
 */
export const readersOf = (env) => (env?.READERS ? String(env.READERS).split(',').map((s) => s.trim()).filter(Boolean) : []);
export const MAX_CODE = 8000; // the game's MAX_LINK_CODE
export const KEEP_DAYS = 60;
/** Losses stored in 24 hours at most; past it, uploads are refused until the day moves on. */
export const DAILY_CAP = 1000;
/** A fight's record unpacked is far smaller than this; anything bigger is junk. */
const MAX_UNPACKED = 200_000;
const DIFFICULTIES = ['story', 'normal', 'hard'];
const MODES = ['campaign', 'daily', 'weekly'];
const BOARD_MODES = ['daily', 'weekly', 'gauntlet'];
export const SCORE_CAP = 500;
export const ECHO_CAP = 500;

/** Events counted per day at most; past it, events are refused until the next day (UTC). */
export const EVENT_CAP = 20_000;
const TALLY_DAYS = 400;
const FIGHT = ['room', 'mode', 'difficulty', 'tier', 'party', 'rounds', 'standing', 'downed', 'input', 'heroesFell', 'foesFell', 'heroesTumbled', 'foesTumbled', 'attempt']; // attempt: a campaign room's go this run
/** The events the game sends and the properties counted for each; anything else is dropped. */
const TALLY_EVENTS = {
  visit: ['returning'], // played in this browser before
  'run-start': ['kind', 'difficulty', 'tier', 'party', 'grave'],
  'run-continue': ['room', 'cleared', 'difficulty', 'tier', 'midFight'],
  'run-abandon': ['room', 'cleared', 'difficulty', 'tier'],
  'fight-won': FIGHT,
  'fight-lost': FIGHT,
  'fight-left': [...FIGHT, 'round'],
  'campaign-won': ['difficulty', 'tier', 'party', 'relics'],
  stop: ['stop', 'choice', 'difficulty'],
  'ease-offered': ['room', 'difficulty'], // the Defeat banner's offer after 3 losses in a room
  'ease-taken': ['room', 'from', 'to'],
  'hero-raised': ['room', 'difficulty'], // Grave mode: the temple raised a fallen hero
  'hero-recruited': ['cls', 'level'], // or a recruit took their place
  'run-fallen': ['room', 'difficulty', 'tier'], // a Grave run with no one left
  'daily-start': ['mode', 'room'],
  'challenge-played': ['room'],
  'replay-watched': ['from', 'room'],
  shared: ['what', 'how'],
  error: ['type', 'file', 'browser'],
  perf: ['fps', 'dpr'],
  // src/statsEvents.js
  'hero-build': ['what', 'cls', 'choice'], // an ability pick, fighting style or second path
  trade: ['act', 'item'], // the pedlar
  'town-built': ['building', 'stage'],
  scouted: ['room', 'result'],
  bounty: ['room', 'met'],
  achievement: ['id'],
  'endless-floor': ['floor', 'gen'],
  'dive-end': ['floor', 'how'],
  'coop-start': ['kind', 'players'], // kind: fight, run or versus
  'versus-end': ['room', 'winner', 'rounds'],
  guild: ['what', 'choice'], // the guild hall: hire, swap, send, expand
  lesson: ['step', 'how'], // the training yard: offered, each step done, skipped, finished
  mission: ['mission', 'result'], // a guild job come home: pass, miss, died
  settings: ['speed', 'motion', 'glow', 'text', 'sound', 'music', 'rolls', 'throwDice', 'colorblind', 'bubbles', 'standalone'],
  'level-up': ['cls', 'level'],
  relic: ['relic', 'room'],
  'long-rest': ['room'],
  'hero-died': ['cls', 'room'], // Grave mode
  'dive-start': ['gen'],
  installed: [],
  used: ['what'], // a tool's first press in a visit
};
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
/** A property's value as stored: a short plain word or a small number, else nothing. */
function tallyValue(v) {
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'number') return Number.isFinite(v) && Math.abs(v) < 100_000 ? String(v) : null;
  return typeof v === 'string' && /^[\w .+-]{1,60}$/.test(v) ? v : null;
}

/**
 * An event as tally rows [day, event, prop, value]: the day's total, the event's own count,
 * each known property, and the combined ones (a fight's room/difficulty, a crash's file:line:col).
 * Null for an event the game doesn't send.
 */
export function tallyRows(name, data, today) {
  if (typeof name !== 'string' || !Object.hasOwn(TALLY_EVENTS, name)) return null;
  const d = data && typeof data === 'object' ? data : {};
  const rows = [[today, '', '', ''], [today, name, '', '']];
  for (const prop of TALLY_EVENTS[name]) {
    const v = tallyValue(d[prop]);
    if (v !== null) rows.push([today, name, prop, v]);
  }
  const pair = (a, b) => (tallyValue(a) !== null && tallyValue(b) !== null ? `${a}/${b}` : null);
  if (FIGHT === TALLY_EVENTS[name] || name === 'fight-left') {
    const rd = pair(d.room, d.difficulty);
    if (rd) rows.push([today, name, 'room/difficulty', rd]);
    const ra = pair(d.room, d.attempt);
    if (ra) rows.push([today, name, 'room/attempt', ra]);
  }
  if (name === 'error' && /^[\w.-]{1,60}$/.test(d.file ?? '') && int(d.line, 0, 1e7) && int(d.col, 0, 1e7)) {
    rows.push([today, name, 'at', `${d.file}:${d.line}:${d.col}`]);
  }
  return rows;
}

const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

/** An upload's fields, checked: { row } to store, or { error }. */
export function checkLoss(body) {
  if (!body || typeof body !== 'object') return { error: 'not an object' };
  const { code, room, difficulty, tier, mode, rounds } = body;
  if (typeof code !== 'string' || !code.length || code.length > MAX_CODE || !/^[\w-]+$/.test(code)) return { error: 'code' };
  if (typeof room !== 'string' || !/^[a-z]{2,20}$/.test(room)) return { error: 'room' };
  if (!DIFFICULTIES.includes(difficulty)) return { error: 'difficulty' };
  if (!int(tier, 0, 99)) return { error: 'tier' };
  if (!MODES.includes(mode)) return { error: 'mode' };
  if (!int(rounds, 1, 999)) return { error: 'rounds' };
  return { row: { code, room, difficulty, tier, mode, rounds } };
}

/**
 * Is `code` a fight in `row`'s room (and difficulty, if given) with `result` ('defeat' or 'victory')?
 * Unpacked as the game packs a #watch= link (deflated JSON in URL-safe base64; see fightLink.js).
 */
export async function checkCode(code, row, wantResult = 'defeat') {
  try {
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader = stream.getReader();
    const parts = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_UNPACKED) { reader.cancel().catch(() => {}); return false; }
      parts.push(value);
    }
    const o = JSON.parse(new TextDecoder().decode(await new Blob(parts).arrayBuffer()));
    return !!o && typeof o.v === 'number' && o.n === row.room && (!row.difficulty || o.d === row.difficulty) && o.r === wantResult
      && Array.isArray(o.l) && !!o.p && typeof o.p === 'object';
  } catch {
    return false;
  }
}

const cleanTag = (s) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 20) : '') || 'Wanderer';

/** A leaderboard score submission, checked: { row } or { error }. */
export function checkScore(body) {
  if (!body || typeof body !== 'object') return { error: 'not an object' };
  const { code, mode, period, room, name, rounds, downed, dmgTaken } = body;
  if (typeof code !== 'string' || !code.length || code.length > MAX_CODE || !/^[\w-]+$/.test(code)) return { error: 'code' };
  if (!BOARD_MODES.includes(mode)) return { error: 'mode' };
  if (typeof period !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(period)) return { error: 'period' };
  if (typeof room !== 'string' || !/^[a-z]{2,20}$/.test(room)) return { error: 'room' };
  if (!int(rounds, 1, 999)) return { error: 'rounds' };
  if (!int(downed, 0, 99)) return { error: 'downed' };
  if (!int(dmgTaken, 0, 99999)) return { error: 'dmgTaken' };
  return { row: { code, mode, period, room, name: cleanTag(name), rounds, downed, dmgTaken } };
}

/** A ghost echo submission (where a hero fell in a daily/weekly), checked: { row } or { error }. */
export function checkEcho(body) {
  if (!body || typeof body !== 'object') return { error: 'not an object' };
  const { mode, period, room, x, z, hero, round } = body;
  if (!BOARD_MODES.includes(mode)) return { error: 'mode' };
  if (typeof period !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(period)) return { error: 'period' };
  if (typeof room !== 'string' || !/^[a-z]{2,20}$/.test(room)) return { error: 'room' };
  if (!int(x, 0, 64)) return { error: 'x' };
  if (!int(z, 0, 64)) return { error: 'z' };
  if (!int(round, 1, 999)) return { error: 'round' };
  return { row: { mode, period, room, x, z, hero: cleanTag(hero), round } };
}

/** The list's filters from the query string, checked. */
export function listQuery(params) {
  const room = params.get('room');
  const difficulty = params.get('difficulty');
  const mode = params.get('mode');
  const before = Number(params.get('before'));
  const limit = Number(params.get('limit'));
  return {
    room: room && /^[a-z]{2,20}$/.test(room) ? room : null,
    difficulty: DIFFICULTIES.includes(difficulty) ? difficulty : null,
    mode: MODES.includes(mode) ? mode : null,
    before: Number.isInteger(before) && before > 0 ? before : null,
    limit: int(limit, 1, 100) ? limit : 50,
  };
}

/** Compares two strings in time that doesn't depend on where they differ. */
function sameKey(a, b) {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/** Pages that may call the Worker from a browser: the game's pages, its readers and the dev server. */
const cors = (origin, players) => ([...players, 'http://localhost:5173'].includes(origin) ? {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin',
} : { Vary: 'Origin' });

const json = (data, status, headers) => new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') ?? '';
    const PLAYERS = playersOf(env);
    const headers = cors(origin, [...PLAYERS, ...readersOf(env)]);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });

    // A co-op room (room.js): a websocket to the room's Durable Object.
    const room = url.pathname.match(/^\/coop\/([A-Z0-9]+)$/);
    if (room) {
      if (!PLAYERS.includes(origin)) return json({ error: 'origin' }, 403, headers);
      if (!CODE.test(room[1])) return json({ error: 'code' }, 400, headers);
      if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'websocket only' }, 426, headers);
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (env.ROOMS && !(await env.ROOMS.limit({ key: ip })).success) return json({ error: 'slow down' }, 429, headers);
      return env.COOP.get(env.COOP.idFromName(room[1])).fetch(request);
    }

    if (url.pathname === '/event' && request.method === 'POST') {
      if (!PLAYERS.includes(origin)) return json({ error: 'origin' }, 403, headers);
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (env.EVENTS && !(await env.EVENTS.limit({ key: ip })).success) return json({ error: 'slow down' }, 429, headers);
      const text = await request.text();
      if (text.length > 2000) return json({ error: 'too long' }, 413, headers);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: 'not json' }, 400, headers); }
      const today = day(Date.now());
      const rows = tallyRows(body?.name, body?.data, today);
      if (!rows) return json({ error: 'event' }, 400, headers);
      const total = await env.DB.prepare("SELECT n FROM tallies WHERE day = ? AND event = '' AND prop = '' AND value = ''").bind(today).first();
      if ((total?.n ?? 0) >= EVENT_CAP) return json({ error: 'full today' }, 429, headers);
      const add = 'INSERT INTO tallies (day, event, prop, value, n) VALUES (?, ?, ?, ?, 1) ON CONFLICT (day, event, prop, value) DO UPDATE SET n = n + 1';
      await env.DB.batch(rows.map((r) => env.DB.prepare(add).bind(...r)));
      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === '/loss' && request.method === 'POST') {
      if (!PLAYERS.includes(origin)) return json({ error: 'origin' }, 403, headers);
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (env.UPLOADS && !(await env.UPLOADS.limit({ key: ip })).success) return json({ error: 'slow down' }, 429, headers);
      const text = await request.text();
      if (text.length > MAX_CODE + 500) return json({ error: 'too long' }, 413, headers);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: 'not json' }, 400, headers); }
      const { row, error } = checkLoss(body);
      if (error) return json({ error }, 400, headers);
      if (!(await checkCode(row.code, row))) return json({ error: 'fight' }, 400, headers);
      const today = await env.DB.prepare('SELECT COUNT(*) AS n FROM losses WHERE at > ?').bind(Date.now() - 86_400_000).first();
      if ((today?.n ?? 0) >= DAILY_CAP) return json({ error: 'full today' }, 429, headers);
      await env.DB.prepare('INSERT INTO losses (at, room, difficulty, tier, mode, rounds, code) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(Date.now(), row.room, row.difficulty, row.tier, row.mode, row.rounds, row.code).run();
      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === '/score' && request.method === 'POST') {
      if (!PLAYERS.includes(origin)) return json({ error: 'origin' }, 403, headers);
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (env.UPLOADS && !(await env.UPLOADS.limit({ key: ip })).success) return json({ error: 'slow down' }, 429, headers);
      const text = await request.text();
      if (text.length > MAX_CODE + 500) return json({ error: 'too long' }, 413, headers);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: 'not json' }, 400, headers); }
      const { row, error } = checkScore(body);
      if (error) return json({ error }, 400, headers);
      if (!(await checkCode(row.code, row, 'victory'))) return json({ error: 'fight' }, 400, headers);
      const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM leaderboard WHERE mode = ? AND period = ?').bind(row.mode, row.period).first();
      if ((count?.n ?? 0) >= SCORE_CAP) return json({ error: 'full' }, 429, headers);
      await env.DB.prepare('INSERT INTO leaderboard (at, mode, period, room, name, rounds, downed, dmg_taken, code) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(Date.now(), row.mode, row.period, row.room, row.name, row.rounds, row.downed, row.dmgTaken, row.code).run();
      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === '/leaderboard' && request.method === 'GET') {
      const mode = url.searchParams.get('mode');
      const period = url.searchParams.get('period');
      if (!BOARD_MODES.includes(mode) || !/^\d{4}-\d{2}-\d{2}$/.test(period ?? '')) return json({ error: 'query' }, 400, headers);
      const { results } = await env.DB.prepare(
        'SELECT id, at, room, name, rounds, downed, dmg_taken AS dmgTaken, code FROM leaderboard WHERE mode = ? AND period = ? ORDER BY rounds ASC, downed ASC, dmg_taken ASC, id ASC LIMIT 25',
      ).bind(mode, period).all();
      return json({ scores: results }, 200, headers);
    }

    if (url.pathname === '/echo' && request.method === 'POST') {
      if (!PLAYERS.includes(origin)) return json({ error: 'origin' }, 403, headers);
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (env.EVENTS && !(await env.EVENTS.limit({ key: ip })).success) return json({ error: 'slow down' }, 429, headers);
      const text = await request.text();
      if (text.length > 500) return json({ error: 'too long' }, 413, headers);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: 'not json' }, 400, headers); }
      const { row, error } = checkEcho(body);
      if (error) return json({ error }, 400, headers);
      const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM echoes WHERE mode = ? AND period = ?').bind(row.mode, row.period).first();
      if ((count?.n ?? 0) >= ECHO_CAP) return json({ error: 'full' }, 429, headers);
      await env.DB.prepare('INSERT INTO echoes (at, mode, period, room, x, z, hero, round) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(Date.now(), row.mode, row.period, row.room, row.x, row.z, row.hero, row.round).run();
      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === '/echoes' && request.method === 'GET') {
      const mode = url.searchParams.get('mode');
      const period = url.searchParams.get('period');
      if (!BOARD_MODES.includes(mode) || !/^\d{4}-\d{2}-\d{2}$/.test(period ?? '')) return json({ error: 'query' }, 400, headers);
      const { results } = await env.DB.prepare(
        'SELECT x, z, hero, round, COUNT(*) AS count FROM echoes WHERE mode = ? AND period = ? GROUP BY x, z ORDER BY MAX(id) DESC LIMIT 16',
      ).bind(mode, period).all();
      return json({ echoes: results }, 200, headers);
    }

    if (url.pathname === '/ghost' && request.method === 'POST') {
      if (!PLAYERS.includes(origin)) return json({ error: 'origin' }, 403, headers);
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (env.UPLOADS && !(await env.UPLOADS.limit({ key: ip })).success) return json({ error: 'slow down' }, 429, headers);
      const text = await request.text();
      if (text.length > 1000) return json({ error: 'too long' }, 413, headers);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: 'not json' }, 400, headers); }
      const name = String(body?.name ?? 'Wanderer').replace(/[^\p{L}\p{N} _.'-]/gu, '').trim().slice(0, 18) || 'Wanderer';
      const level = Math.max(3, Math.min(8, Number(body?.level) | 0));
      const power = Math.max(100, Math.min(2000, Number(body?.power) | 0));
      const classes = body?.classes && typeof body.classes === 'object' ? body.classes : { F: 'F', W: 'W', R: 'R', C: 'C' };
      const relics = Array.isArray(body?.relics) ? body.relics.slice(0, 6).map(String) : [];
      await env.DB.prepare('INSERT INTO ghosts (at, name, level, power, classes_json, relics_json) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(Date.now(), name, level, power, JSON.stringify(classes), JSON.stringify(relics)).run();
      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === '/ghosts' && request.method === 'GET') {
      const { results } = await env.DB.prepare(
        'SELECT id, at, name, level, power, classes_json, relics_json FROM ghosts ORDER BY power DESC, id DESC LIMIT 12',
      ).all();
      const ghosts = results.map((r) => ({
        id: `live-${r.id}`,
        name: r.name,
        level: r.level,
        power: r.power,
        classes: JSON.parse(r.classes_json),
        relics: JSON.parse(r.relics_json),
      }));
      return json({ ghosts }, 200, headers);
    }

    if (url.pathname === '/spire' && request.method === 'POST') {
      if (!PLAYERS.includes(origin)) return json({ error: 'origin' }, 403, headers);
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (env.UPLOADS && !(await env.UPLOADS.limit({ key: ip })).success) return json({ error: 'slow down' }, 429, headers);
      const text = await request.text();
      if (text.length > 400) return json({ error: 'too long' }, 413, headers);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: 'not json' }, 400, headers); }
      const period = String(body?.period ?? '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(period)) return json({ error: 'period' }, 400, headers);
      const name = String(body?.name ?? 'Wanderer').replace(/[^\p{L}\p{N} _.'-]/gu, '').trim().slice(0, 18) || 'Wanderer';
      const floor = Math.max(1, Math.min(999, Number(body?.floor) | 0));
      const rounds = Math.max(1, Math.min(999, Number(body?.rounds) | 0));
      await env.DB.prepare('INSERT INTO spire_runs (at, period, name, floor, rounds) VALUES (?, ?, ?, ?, ?)')
        .bind(Date.now(), period, name, floor, rounds).run();
      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === '/spire-leaderboard' && request.method === 'GET') {
      const period = url.searchParams.get('period') ?? '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(period)) return json({ error: 'period' }, 400, headers);
      const { results } = await env.DB.prepare(
        'SELECT id, at, name, floor, rounds FROM spire_runs WHERE period = ? ORDER BY floor DESC, rounds ASC, id ASC LIMIT 20',
      ).bind(period).all();
      return json({ entries: results }, 200, headers);
    }

    if (url.pathname === '/custom-maps' && request.method === 'POST') {
      if (!PLAYERS.includes(origin)) return json({ error: 'origin' }, 403, headers);
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (env.UPLOADS && !(await env.UPLOADS.limit({ key: ip })).success) return json({ error: 'slow down' }, 429, headers);
      const text = await request.text();
      if (text.length > 900) return json({ error: 'too long' }, 413, headers);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: 'not json' }, 400, headers); }
      const code = String(body?.code ?? '').trim();
      if (!code.startsWith('CRYPT-') || code.length > 600 || !/^CRYPT-[A-Za-z0-9_-]+$/.test(code)) {
        return json({ error: 'code' }, 400, headers);
      }
      const name = String(body?.name ?? 'Custom Crypt').replace(/[^\p{L}\p{N} _.'-]/gu, '').trim().slice(0, 28) || 'Custom Crypt';
      const author = String(body?.author ?? 'Wanderer').replace(/[^\p{L}\p{N} _.'-]/gu, '').trim().slice(0, 18) || 'Wanderer';
      const partyLevel = Math.max(3, Math.min(8, Number(body?.partyLevel) | 0 || 4));
      const weather = ['none', 'rain', 'storm', 'blizzard', 'ashfall', 'bloodmoon'].includes(body?.weather) ? body.weather : 'none';
      await env.DB.prepare(
        'INSERT OR IGNORE INTO custom_maps (at, name, author, code, party_level, weather) VALUES (?, ?, ?, ?, ?, ?)',
      ).bind(Date.now(), name, author, code, partyLevel, weather).run();
      return json({ ok: true }, 201, headers);
    }

    if (url.pathname === '/custom-maps' && request.method === 'GET') {
      const { results } = await env.DB.prepare(
        'SELECT id, at, name, author, code, party_level, weather, upvotes, plays, clears FROM custom_maps ORDER BY upvotes DESC, id DESC LIMIT 24',
      ).all();
      return json({ maps: results }, 200, headers);
    }

    if (url.pathname === '/custom-maps/vote' && request.method === 'POST') {
      if (!PLAYERS.includes(origin)) return json({ error: 'origin' }, 403, headers);
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (env.UPLOADS && !(await env.UPLOADS.limit({ key: ip })).success) return json({ error: 'slow down' }, 429, headers);
      let body;
      try { body = JSON.parse(await request.text()); } catch { return json({ error: 'not json' }, 400, headers); }
      const id = Number(body?.id);
      if (!Number.isInteger(id) || id < 1) return json({ error: 'id' }, 400, headers);
      await env.DB.prepare('UPDATE custom_maps SET upvotes = upvotes + 1 WHERE id = ?').bind(id).run();
      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === '/custom-maps/result' && request.method === 'POST') {
      if (!PLAYERS.includes(origin)) return json({ error: 'origin' }, 403, headers);
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (env.UPLOADS && !(await env.UPLOADS.limit({ key: ip })).success) return json({ error: 'slow down' }, 429, headers);
      let body;
      try { body = JSON.parse(await request.text()); } catch { return json({ error: 'not json' }, 400, headers); }
      const id = Number(body?.id);
      if (!Number.isInteger(id) || id < 1) return json({ error: 'id' }, 400, headers);
      const clearInc = body?.won ? 1 : 0;
      await env.DB.prepare('UPDATE custom_maps SET plays = plays + 1, clears = clears + ? WHERE id = ?').bind(clearInc, id).run();
      return new Response(null, { status: 204, headers });
    }

    const keyed = () => !!env.READ_KEY && sameKey(request.headers.get('Authorization') ?? '', `Bearer ${env.READ_KEY}`);

    if (url.pathname === '/tallies' && request.method === 'GET') {
      if (!keyed()) return json({ error: 'key' }, 401, headers);
      // ?day=YYYY-MM-DD: that day alone (the daily crash check); else ?days=N up to today.
      const one = url.searchParams.get('day');
      const n = Number(url.searchParams.get('days'));
      const days = int(n, 1, TALLY_DAYS) ? n : 7;
      const [from, to] = /^\d{4}-\d{2}-\d{2}$/.test(one ?? '') ? [one, one] : [day(Date.now() - (days - 1) * 86_400_000), day(Date.now())];
      const { results } = await env.DB.prepare("SELECT event, prop, value, SUM(n) AS n FROM tallies WHERE day >= ? AND day <= ? AND event != '' GROUP BY event, prop, value")
        .bind(from, to).all();
      return json({ tallies: results }, 200, headers);
    }

    if (url.pathname === '/days' && request.method === 'GET') {
      if (!keyed()) return json({ error: 'key' }, 401, headers);
      const n = Number(url.searchParams.get('days'));
      const days = int(n, 1, TALLY_DAYS) ? n : 30;
      const { results } = await env.DB.prepare("SELECT day, event, prop, value, SUM(n) AS n FROM tallies WHERE day >= ? AND day <= ? AND event IN ('fight-won', 'fight-lost') AND prop IN ('', 'room') GROUP BY day, event, prop, value")
        .bind(day(Date.now() - (days - 1) * 86_400_000), day(Date.now())).all();
      return json({ days: results }, 200, headers);
    }

    if (url.pathname === '/summary' && request.method === 'GET') {
      if (!keyed()) return json({ error: 'key' }, 401, headers);
      const { mode } = listQuery(url.searchParams);
      const now = Date.now();
      const sql = `SELECT room, difficulty, SUM(at > ?) AS week, COUNT(*) AS month FROM losses WHERE at > ?${mode ? ' AND mode = ?' : ''} GROUP BY room, difficulty`;
      const { results } = await env.DB.prepare(sql).bind(now - 7 * 86_400_000, now - 30 * 86_400_000, ...(mode ? [mode] : [])).all();
      return json({ rooms: results }, 200, headers);
    }

    if (url.pathname === '/losses' && request.method === 'GET') {
      if (!keyed()) return json({ error: 'key' }, 401, headers);
      const q = listQuery(url.searchParams);
      const where = [];
      const args = [];
      for (const k of ['room', 'difficulty', 'mode']) if (q[k]) { where.push(`${k} = ?`); args.push(q[k]); }
      if (q.before) { where.push('id < ?'); args.push(q.before); }
      const sql = `SELECT id, at, room, difficulty, tier, mode, rounds, code FROM losses${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY id DESC LIMIT ?`;
      const { results } = await env.DB.prepare(sql).bind(...args, q.limit).all();
      return json({ losses: results }, 200, headers);
    }

    return json({ error: 'not found' }, 404, headers);
  },

  async scheduled(event, env) {
    const cutoff = Date.now() - KEEP_DAYS * 86_400_000;
    await env.DB.prepare('DELETE FROM losses WHERE at < ?').bind(cutoff).run();
    await env.DB.prepare('DELETE FROM leaderboard WHERE at < ?').bind(cutoff).run();
    await env.DB.prepare('DELETE FROM echoes WHERE at < ?').bind(cutoff).run();
    await env.DB.prepare('DELETE FROM tallies WHERE day < ?').bind(day(Date.now() - TALLY_DAYS * 86_400_000)).run();
  },
};
