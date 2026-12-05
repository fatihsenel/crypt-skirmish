// The unlisted ?losses page: real players' lost fights, sent by the game (src/stats.js,
// sendLoss) to the loss-replay Workers (worker/): GitHub Pages' and the itch.io build's, each
// read with its own key (kept in this browser). At the top, the play stats from the Workers'
// tallies (the weekly digest's numbers) as tiles and a table of rooms; losses over time, a bar a
// day with the loss rate's line (the Workers' /days, for every room or the one chosen); where players fall,
// a bar a room by difficulty (the Workers' /summary, 7 and 30 days); then the newest losses as
// cards, each replayed here (game/lossStory.js) to show its party, who fell when and to what,
// and the foes left standing, with Watch opening the game's replay in a new tab. A fight
// recorded before the rules changed no longer replays, and says so. A site, the days, a room,
// a difficulty and a mode narrow what's shown; a room's name anywhere filters to it. Between them
// the autopsy adds up the replayed cards (lossStory.js's autopsy): the deadliest foes, the
// classes that fall and how soon, and each room's map with a dot where heroes fell.

import '../styles/losses.css'; // this page's styles, kept off the title's budget
import { NODES } from '../game/campaign.js';
import { levelById } from '../game/maps.js';
import { decodeFight } from '../game/fightLink.js';
import { lossStory, autopsy } from '../game/lossStory.js';
import { readTallies, sum, shares, ranked, comebackText, WORKERS, SITE_NAMES } from '../tallies.js';
import { unitIcon } from './icons.js';
import { hints } from './hints.js';
import { TUNINGS } from './tunings.js';

export const KEY_STORE = 'crypt-skirmish:loss-key';
export const ITCH_KEY_STORE = 'crypt-skirmish:loss-key-itch';
/** The two Workers, each with the key it's read with. */
export const SITES = [
  { id: 'pages', name: SITE_NAMES.pages, api: WORKERS.pages, store: KEY_STORE },
  { id: 'itch', name: SITE_NAMES.itch, api: WORKERS.itch, store: ITCH_KEY_STORE },
];
const siteName = (id) => SITES.find((s) => s.id === id)?.name ?? id;

const rooms = Object.entries(NODES).filter(([, n]) => n.kind === 'fight').map(([id, n]) => [id, levelById(n.level).name]);
const roomName = (id) => rooms.find(([r]) => r === id)?.[1] ?? id;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const readKey = (site) => { try { return localStorage.getItem(site.store) ?? ''; } catch { return ''; } };
const writeKey = (site, k) => { try { if (k) localStorage.setItem(site.store, k); else localStorage.removeItem(site.store); } catch { /* this visit only */ } };

const DIFFICULTIES = [['story', 'Story'], ['normal', 'Normal'], ['hard', 'Hard']];
const MODES = [['campaign', 'Campaign'], ['daily', 'Daily'], ['weekly', 'Weekly']];
const order = (id) => { const i = rooms.findIndex(([r]) => r === id); return i < 0 ? rooms.length : i; };
const count = (n) => Number.isInteger(n) && n >= 0;
const PAGE = 30; // losses a site, a page
const roomButton = (id) => `<button type="button" class="link" data-room="${esc(id)}">${esc(roomName(id))}</button>`;

/**
 * The Workers' per-room, per-difficulty counts (from either site) as one row a room:
 * { room, week, month, by: { hard: { week, month }, … } }, the most losses in 30 days first,
 * then in 7 days, then in campaign order. Rows with no losses are left out.
 */
export function summaryRows(list) {
  const byRoom = new Map();
  for (const r of Array.isArray(list) ? list : []) {
    if (!r || typeof r.room !== 'string' || !count(r.week) || !count(r.month) || !r.month) continue;
    const row = byRoom.get(r.room) ?? { room: r.room, week: 0, month: 0, by: {} };
    row.week += r.week;
    row.month += r.month;
    const d = row.by[r.difficulty] ?? { week: 0, month: 0 };
    row.by[r.difficulty] = { week: d.week + r.week, month: d.month + r.month };
    byRoom.set(r.room, row);
  }
  return [...byRoom.values()].sort((a, b) => b.month - a.month || b.week - a.week || order(a.room) - order(b.room));
}

/** Where they fall: a bar a room, split by difficulty, as long as its 30 days' losses. */
export function summaryHtml(rows) {
  const most = Math.max(1, ...rows.map((r) => r.month));
  return rows.map((r) => {
    const parts = DIFFICULTIES.filter(([d]) => r.by[d]?.month).map(([d, label]) => `<i class="d-${d}" style="width:${(100 * r.by[d].month) / most}%" data-hint="${label}: ${r.by[d].week} in 7 days, ${r.by[d].month} in 30"></i>`).join('');
    return `<li><span class="fall-room">${roomButton(r.room)}</span><span class="fall-bar" aria-hidden="true">${parts}</span><span class="fall-n"><b>${r.week}</b> / ${r.month}</span></li>`;
  }).join('');
}

/** A tile's change from the period before: "▲ 12", "▼ 3" or "even"; `worse` when up is bad. */
function delta(n, before, worse = false) {
  if (before == null) return '';
  const d = n - before;
  if (!d) return '<span class="tile-d">even</span>';
  const bad = (d > 0) === worse;
  return `<span class="tile-d ${bad ? 'bad' : 'good'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}</span>`;
}

const per = (x) => `${Math.round(x * 100)}%`;
/** Why a room is flagged (tallies.js's toTune), in words. */
const tuneWhy = (f) => (f.why === 'hard'
  ? `${per(f.rate)} of ${f.fights} fights lost, the rest ${per(f.rest)}`
  : `left half-way in ${per(f.rate)} of ${f.fights} fights, the rest ${per(f.rest)}`);
const tuneTag = (f) => `<span class="tune-tag ${f.why}" data-hint="${esc(tuneWhy(f))}">${f.why === 'hard' ? 'Too hard' : 'Often left'}</span>`;

/**
 * Play stats from the Workers' tally rows, as HTML: tiles for the totals (with the change from
 * the same days before when `wider` is given), each room's fights, and a line a site when
 * `sites` ([{ name, tallies }]) holds more than one.
 */
export function statsHtml(rows, wider, sites = []) {
  const t = readTallies(rows, wider);
  const was = wider ? readTallies(wider) : null;
  const n = t.count;
  const prev = (e) => (was ? was.count(e) - n(e) : null);
  const won = n('fight-won'); const lost = n('fight-lost');
  const rate = won + lost ? Math.round((100 * lost) / (won + lost)) : null;
  const prevRate = was && prev('fight-won') + prev('fight-lost') ? Math.round((100 * prev('fight-lost')) / (prev('fight-won') + prev('fight-lost'))) : null;
  const tile = (label, value, d, sub = '') => `<div class="tile"><span class="tile-label">${label}</span><b class="tile-n">${value}</b>${d}${sub ? `<span class="tile-sub">${sub}</span>` : ''}</div>`;
  const tiles = [
    tile('Visits', n('visit'), delta(n('visit'), prev('visit')), `${t.returning} returning`),
    tile('Runs started', n('run-start'), delta(n('run-start'), prev('run-start')), `${n('run-continue')} continued`),
    tile('Fights won', won, delta(won, prev('fight-won'))),
    tile('Fights lost', lost, delta(lost, prev('fight-lost'), true), `${n('fight-left')} left half-way`),
    tile('Loss rate', rate == null ? '–' : `${rate}%`, rate == null ? '' : delta(rate, prevRate, true)),
    tile('Campaigns won', n('campaign-won'), delta(n('campaign-won'), prev('campaign-won')), `${n('daily-start')} dailies started`),
    tile('Crashes', n('error'), delta(n('error'), prev('error'), true)),
  ].join('');
  const split = sites.length > 1 ? `<p class="by-site">${sites.map((s) => {
    const st = readTallies(s.tallies);
    return `<span><b>${esc(s.name)}</b> ${st.count('visit')} visits · ${st.count('fight-won') + st.count('fight-lost')} fights</span>`;
  }).join('')}</p>` : '';
  const flag = new Map(t.tune.map((f) => [f.id, f]));
  const roomRows = t.rooms.map((r) => {
    const fought = r.won + r.lost;
    const p = fought ? Math.round((100 * r.lost) / fought) : 0;
    const f = flag.get(r.id);
    return `<tr${f ? ` class="tuned"` : ''}><th scope="row">${roomButton(r.id)}${f ? ` ${tuneTag(f)}` : ''}</th><td>${r.won}</td><td>${r.lost}</td><td>${r.left}</td><td class="rate">${fought ? `<span class="rate-bar" aria-hidden="true"><i style="width:${p}%"></i></span>${p}%` : '–'}</td></tr>`;
  }).join('');
  const also = [
    n('error') ? `<li><b>Crashes</b> ${esc(ranked(t.values('error', 'browser')))}; at ${esc(ranked(t.values('error', 'at')))}</li>` : '',
    t.comebacks ? `<li><b>Comebacks</b> ${esc(comebackText(t.comebacks))}</li>` : '',
    sum(t.inputs) ? `<li><b>Input</b> ${esc(shares(t.inputs))}</li>` : '',
    sum(t.perf) ? `<li><b>Frame rate</b> ${esc(shares(t.perf))} (${sum(t.perf)} visits)</li>` : '',
    t.falls.heroes + t.falls.foes ? `<li><b>Chasms</b> ${t.falls.heroes} heroes fell, ${t.falls.foes} foes sent over</li>` : '',
    t.tumbles.heroes + t.tumbles.foes ? `<li><b>Stairs</b> ${t.tumbles.foes} foes pushed down, ${t.tumbles.heroes} heroes thrown down</li>` : '',
  ].join('');
  const tune = t.tune.length ? `<div class="tune">
      <h3>Rooms to tune</h3>
      <ul>${t.tune.map((f) => `<li>${tuneTag(f)}${roomButton(f.id)}<span>${tuneWhy(f)}</span></li>`).join('')}</ul>
    </div>` : '';
  return `<div class="tiles">${tiles}</div>${split}${tune}
    ${roomRows ? `<table class="stats-rooms"><thead><tr><th>Room</th><th>Won</th><th>Lost</th><th>Left</th><th>Loss rate</th></tr></thead><tbody>${roomRows}</tbody></table>` : '<p class="losses-quiet">No fights ended.</p>'}
    ${also ? `<ul class="stats-also">${also}</ul>` : ''}
    ${wider ? '<p class="losses-legend">▲▼ the change from the same number of days before.</p>' : ''}`;
}

const DAY = 86_400_000;
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

/**
 * The Workers' /days rows (every site's together) as one { day, won, lost } a day for the
 * `days` up to `today` (UTC, as the Workers count), oldest first; `room` '' for every room.
 */
export function dailyFights(rows, days, room = '', today = isoDay(Date.now())) {
  const end = Date.parse(`${today}T00:00:00Z`);
  const out = Array.from({ length: days }, (_, i) => ({ day: isoDay(end - (days - 1 - i) * DAY), won: 0, lost: 0 }));
  const at = new Map(out.map((d) => [d.day, d]));
  for (const r of Array.isArray(rows) ? rows : []) {
    const d = at.get(r?.day);
    if (!d || !count(r.n) || (room ? r.prop !== 'room' || r.value !== room : r.prop !== '')) continue;
    if (r.event === 'fight-lost') d.lost += r.n;
    else if (r.event === 'fight-won') d.won += r.n;
  }
  return out;
}

const shortDay = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
const rateOf = (d) => (d.won + d.lost ? Math.round((100 * d.lost) / (d.won + d.lost)) : null);

/** The balance changes (TUNINGS) on the series' days, for every room or `room`, oldest first. */
export function changesIn(series, room = '', list = TUNINGS) {
  const days = new Set(series.map((d) => d.day));
  return list.filter((c) => days.has(c.day) && (!c.room || !room || c.room === room)).sort((a, b) => a.day.localeCompare(b.day));
}

/** dailyFights' days as a chart: a bar a day (lost under won) and the loss rate as a line. */
export function trendHtml(series, changes = []) {
  const lost = series.reduce((n, d) => n + d.lost, 0);
  const won = series.reduce((n, d) => n + d.won, 0);
  if (!lost && !won) return '<p class="losses-quiet">No fight ended in these days.</p>';
  const top = Math.max(...series.map((d) => d.won + d.lost));
  const n = series.length;
  const bars = series.map((d) => {
    const r = rateOf(d);
    const what = `${shortDay(d.day)}: ${d.lost} lost, ${d.won} won${r == null ? '' : ` (${r}%)`}`;
    return `<div class="trend-day" data-hint="${esc(what)}"><i class="lost" style="height:${(d.lost / top * 100).toFixed(1)}%"></i><i class="won" style="height:${(d.won / top * 100).toFixed(1)}%"></i></div>`;
  }).join('');
  // The rate's line, broken over days with no fights; a lone day gets a short dash.
  const runs = [];
  series.forEach((d, i) => {
    const r = rateOf(d);
    if (r == null) return void (runs.at(-1)?.length && runs.push([]));
    if (!runs.length) runs.push([]);
    runs.at(-1).push([(i + 0.5) / n * 100, 100 - r]);
  });
  const lines = runs.filter((p) => p.length).map((p) => {
    const pts = p.length > 1 ? p : [[p[0][0] - 35 / n, p[0][1]], [p[0][0] + 35 / n, p[0][1]]];
    return `<polyline points="${pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')}"/>`;
  }).join('');
  const ticks = [...new Set([0, Math.floor((n - 1) / 2), n - 1])].map((i) => `<span style="left:${((i + 0.5) / n * 100).toFixed(2)}%">${esc(shortDay(series[i].day))}</span>`).join('');
  // A balance change: a flagged line on its day, its words (and the room) on the flag's card.
  const byDay = new Map();
  for (const c of changes) byDay.set(c.day, [...(byDay.get(c.day) ?? []), c]);
  const marks = [...byDay].map(([day, cs]) => {
    const i = series.findIndex((d) => d.day === day);
    if (i < 0) return '';
    const what = `${shortDay(day)}, balance change: ${cs.map((c) => (c.room ? `${roomName(c.room)}: ${c.text}` : c.text)).join('; ')}`;
    return `<span class="trend-mark" style="left:${((i + 0.5) / n * 100).toFixed(2)}%" tabindex="0" data-hint="${esc(what)}"><i>${cs.length > 1 ? cs.length : '◆'}</i></span>`;
  }).join('');
  return `<p class="trend-sum"><b>${lost} lost</b> · ${won} won · loss rate <b>${Math.round((100 * lost) / (lost + won))}%</b></p>
    <div class="trend">
      <div class="trend-bars">${bars}</div>
      <svg class="trend-rate" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="0" y1="50" x2="100" y2="50"/>${lines}</svg>
      <span class="trend-axis" aria-hidden="true"><i>100%</i><i>50%</i><i>0%</i></span>${marks}
    </div>
    <div class="trend-ticks" aria-hidden="true">${ticks}</div>
    <p class="losses-legend"><i class="key d-hard"></i>lost <i class="key trend-won-key"></i>won <i class="key trend-rate-key"></i>loss rate, a day at a time (UTC days).${marks ? ' <i class="key trend-mark-key"></i>balance change.' : ''}</p>`;
}

/** "just now", "12 min ago", "3 h ago", "2 days ago", else the date. */
export function ago(at, now = Date.now()) {
  const m = Math.round((now - at) / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  if (m < 24 * 60) return `${Math.round(m / 60)} h ago`;
  if (m < 7 * 24 * 60) { const d = Math.round(m / 1440); return `${d} day${d === 1 ? '' : 's'} ago`; }
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

// Triage: a loss marked seen, with a note, kept in this browser by site and id.
export const TRIAGE_STORE = 'crypt-skirmish:losses-seen';
const TRIAGE_DAYS = 90; // the Workers keep losses 60 days
const triageId = (l) => `${l.site}:${l.id}`;
const NOTE_MAX = 200;

/** A loss's triage in `t` (TRIAGE_STORE's map): { seen, note } (and its `at` once set). */
export function triageOf(t, l) {
  const m = t && typeof t === 'object' ? t[triageId(l)] : null;
  return m && typeof m === 'object' ? { seen: !!m.seen, note: typeof m.note === 'string' ? m.note : '', ...(m.at ? { at: m.at } : {}) } : { seen: false, note: '' };
}

/** `t` with `patch` ({ seen } and/or { note }) on loss `l`, cleared marks and old ones dropped. */
export function setTriage(t, l, patch, now = Date.now()) {
  const out = {};
  for (const [k, m] of Object.entries(t && typeof t === 'object' ? t : {})) if (m && now - (m.at ?? 0) <= TRIAGE_DAYS * DAY) out[k] = m;
  const m = { ...triageOf(out, l), ...patch, at: l.at };
  m.seen = !!m.seen;
  m.note = String(m.note ?? '').trim().slice(0, NOTE_MAX);
  if (m.seen || m.note) out[triageId(l)] = m;
  else delete out[triageId(l)];
  return out;
}

const readTriage = () => { try { return JSON.parse(localStorage.getItem(TRIAGE_STORE)) ?? {}; } catch { return {}; } };
const writeTriage = (t) => { try { localStorage.setItem(TRIAGE_STORE, JSON.stringify(t)); } catch { /* this visit only */ } };

const hex = (c) => `#${(c ?? 0x888888).toString(16).padStart(6, '0')}`;

/**
 * A lost fight as a card. `story` is lossStory's (the party, falls, killers, foes), null when
 * the record no longer replays, undefined while it's being replayed.
 */
export function lossCard(l, story, now = Date.now(), mark = { seen: false, note: '' }) {
  const tier = l.tier ? ` +${esc(l.tier)}` : '';
  const diff = DIFFICULTIES.some(([d]) => d === l.difficulty) ? l.difficulty : 'normal';
  const code = typeof l.code === 'string' && /^[\w-]+$/.test(l.code) ? l.code : null;
  const when = new Date(l.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const head = `<header><h3>${roomButton(l.room)}</h3><span class="site site-${esc(l.site)}">${esc(siteName(l.site))}</span></header>
    <p class="loss-meta"><span class="pill d-${diff}">${esc(l.difficulty)}${tier}</span><span>${esc(l.mode)}</span><span>${esc(l.rounds)} rounds</span><time datetime="${new Date(l.at).toISOString()}" data-hint="${esc(when)}">${esc(ago(l.at, now))}</time></p>`;
  let body;
  const triage = `<div class="loss-triage"><button type="button" class="triage-seen" aria-pressed="${!!mark.seen}">Seen</button><input class="loss-note" maxlength="${NOTE_MAX}" placeholder="Note" aria-label="Note on this loss" value="${esc(mark.note ?? '')}" /></div>`;
  if (story === undefined) body = '<p class="loss-wait">Replaying…</p>';
  else if (!story || !code) body = `<p class="loss-old">Recorded under older rules: it no longer replays.</p>${triage}`;
  else {
    const party = story.party.map((h) => {
      const what = `${h.cls} ${h.level}${h.fell ? `, fell in round ${h.fell}` : ', still standing'}`;
      return `<li class="${h.fell ? 'fell' : 'up'}" style="--c:${hex(h.color)}" data-hint="${esc(what)}">${unitIcon({ code: h.code })}${h.fell ? `<small>R${h.fell}</small>` : ''}</li>`;
    }).join('');
    const killers = Object.entries(story.killers).sort((a, b) => b[1] - a[1]).map(([k, c]) => `<b>${esc(k)}</b>${c > 1 ? ` ×${c}` : ''}`).join(', ');
    const hp = Math.round(story.foes.hp * 100);
    body = `<ul class="loss-party">${party}</ul>
      ${killers ? `<p class="loss-killers">Fell to ${killers}</p>` : ''}
      ${cardNotes(story)}
      <div class="loss-foes"><span>${story.foes.left} of ${story.foes.total} foes standing, ${hp}% of their HP</span><span class="foe-bar" aria-hidden="true"><i style="width:${hp}%"></i></span></div>
      ${triage}
      <footer><a class="watch" href="./#watch=${code}" target="_blank" rel="noopener">Watch the replay</a></footer>`;
  }
  return `<article class="loss d-${diff}${story === null ? ' old' : ''}${mark.seen ? ' seen' : ''}" data-triage="${esc(triageId(l))}">${head}${body}</article>`;
}

// A room's map for the autopsy: floor, water, chasms, props and stairs as one path each over the
// walls' dark (the map as the room begins: nothing it breaks or opens).
const TILE = { '~': 'water', _: 'chasm', '&': 'prop', '=': 'prop', '|': 'prop', '*': 'prop', '!': 'prop', '[': 'stair', ']': 'stair', '>': 'stair', '$': 'prop' };
const MAP_KINDS = ['floor', 'water', 'chasm', 'prop', 'stair'];

/** A room's map with a dot a tile where heroes fell (their count on it), '' for a room not known. */
export function deathMap(room, falls) {
  const node = NODES[room];
  const rows = node && levelById(node.level)?.rows;
  if (!rows) return '';
  const w = rows[0].length;
  const h = rows.length;
  const paths = Object.fromEntries(MAP_KINDS.map((k) => [k, '']));
  rows.forEach((row, z) => [...row].forEach((ch, x) => {
    if (ch === '#') return;
    const kind = TILE[ch] ?? 'floor';
    if (kind === 'prop' || kind === 'stair') paths.floor += `M${x} ${z}h1v1h-1z`;
    paths[kind] += kind === 'prop' ? `M${x + 0.22} ${z + 0.22}h0.56v0.56h-0.56z` : `M${x} ${z}h1v1h-1z`;
  }));
  const svg = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${MAP_KINDS.map((k) => paths[k] && `<path class="m-${k}" d="${paths[k]}"/>`).join('')}</svg>`;
  const at = new Map();
  for (const f of falls) {
    if (!(f.x >= 0 && f.x < w && f.z >= 0 && f.z < h)) continue;
    const k = `${f.x},${f.z}`;
    at.set(k, [...(at.get(k) ?? []), f]);
  }
  const dots = [...at.values()].map((here) => {
    const [f] = here;
    const what = here.map((d) => `${d.cls}, round ${d.round}, to ${d.by}`).join('; ');
    return `<i class="fall-dot${here.length > 1 ? ' many' : ''}" style="left:${((f.x + 0.5) / w * 100).toFixed(2)}%;top:${((f.z + 0.5) / h * 100).toFixed(2)}%;--c:${hex(f.color)}" data-hint="${esc(what)}">${here.length > 1 ? `<b>${here.length}</b>` : ''}</i>`;
  }).join('');
  return `<div class="death-map" style="aspect-ratio:${w} / ${h}">${svg}${dots}</div>`;
}

const MAPS = 6; // rooms drawn, the most falls first
// What a fallen hero still had (lossStory's `kept`), as words: a row's name and a count's.
const KEPT = [
  ['potions', 'Potions', (n) => plural(n, 'potion')],
  ['slots', 'Spell slots', (n) => plural(n, 'spell slot')],
  ['supplies', 'Flasks and caltrops', (n) => plural(n, 'supply', 'supplies')],
  ['scrolls', 'Scrolls', (n) => plural(n, 'scroll')],
  ['secondWind', 'Second Wind', () => 'Second Wind'],
  ['layOnHands', 'Lay on Hands', (n) => `${n} HP of Lay on Hands`],
];
const one = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1));

/** A card's line: how the party came in, its dice and what its fallen still had. */
function cardNotes(story) {
  const out = [];
  if (story.start && story.start.hp < 0.995) out.push(`came in at ${Math.round(story.start.hp * 100)}% HP`);
  const { heroes: me, foes: them } = story.dice ?? {};
  if (me?.n && them?.n) out.push(`d20s ${one(me.mean)} against ${one(them.mean)}`);
  const left = KEPT.map(([k, , word]) => {
    const n = story.party.filter((h) => h.fell && h.kept).reduce((t, h) => t + Number(h.kept[k] || 0), 0);
    return n ? word(n) : '';
  }).filter(Boolean);
  if (left.length) out.push(`fell with ${left.join(', ')}`);
  return out.length ? `<p class="loss-notes">${esc(out.join(' · '))}</p>` : '';
}

/** The autopsy's second row: what fallen heroes still had, and how the parties came in. */
function whyHtml(a) {
  if (!a.unused) return '';
  const rows = KEPT.filter(([k]) => a.unused[k]?.parties).map(([k, name, word]) => {
    const u = a.unused[k];
    const extra = k === 'slots' && u.high ? `, ${u.high} with 3rd level or higher` : '';
    return `<li><span class="ap-name">${name}</span><span class="ap-n">${u.parties} of ${a.losses} parties${k === 'secondWind' ? '' : ` · ${esc(word(u.n))}`}${extra}</span>
      <span class="ap-bar gold" aria-hidden="true"><i style="width:${(u.parties / a.losses * 100).toFixed(1)}%"></i></span></li>`;
  }).join('');
  const { arrival: c, luck: l } = a;
  const came = [
    `<li><b>${Math.round(c.hp * 100)}%</b> of their HP on average; ${c.hurt} of ${a.losses} came in hurt (under three quarters)</li>`,
    `<li>Heroes at level ${one(c.level)} on average</li>`,
    l.heroes != null && l.foes != null ? `<li>Heroes rolled <b>${one(Math.round(l.heroes * 10) / 10)}</b> on their d20s to hit, the foes <b>${one(Math.round(l.foes * 10) / 10)}</b>; ${l.unlucky} unlucky ${l.unlucky === 1 ? 'party' : 'parties'} (2 lower or more)</li>` : '',
  ].join('');
  return `<div class="autopsy ap-why">
      <div class="ap-col"><h3>Unused when they fell</h3>${rows ? `<ol class="ap-list">${rows}</ol>` : '<p class="losses-quiet">They used everything they had.</p>'}</div>
      <div class="ap-col"><h3>How they came in</h3><ul class="ap-came">${came}</ul></div>
    </div>`;
}
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The autopsy panel's body from lossStory.js's `autopsy`. */
export function autopsyHtml(a) {
  if (!a?.losses) return '<p class="losses-quiet">The losses below are still being replayed.</p>';
  const top = a.foes[0]?.n || 1;
  const foes = a.foes.slice(0, 8).map((f) => `<li>
      <span class="ap-icon">${unitIcon({ code: f.code })}</span>
      <span class="ap-name">${esc(f.name)}</span>
      <span class="ap-n">${plural(f.n, 'hero', 'heroes')} · ${plural(f.rooms.length, 'room')}</span>
      <span class="ap-bar" aria-hidden="true"><i style="width:${(f.n / top * 100).toFixed(1)}%"></i></span>
    </li>`).join('');
  const classes = a.classes.map((c) => `<li style="--c:${hex(c.color)}">
      <span class="ap-hero">${unitIcon({ code: c.code })}</span>
      <span class="ap-name">${esc(c.cls)}</span>
      <span class="ap-n">fell ${c.fell} of ${c.of}${c.first ? ` · fell first in ${c.first}` : ''}${c.round ? ` · round ${c.round}` : ''}</span>
      <span class="ap-bar split" aria-hidden="true"><i class="first" style="width:${(c.first / c.of * 100).toFixed(1)}%"></i><i style="width:${((c.fell - c.first) / c.of * 100).toFixed(1)}%"></i></span>
    </li>`).join('');
  const maps = a.rooms.slice(0, MAPS).map((r) => `<figure>
      <figcaption>${roomButton(r.room)}<span>${plural(r.falls.length, 'fall')} in ${plural(r.losses, 'loss', 'losses')}</span></figcaption>
      ${deathMap(r.room, r.falls)}
    </figure>`).join('');
  return `<div class="autopsy">
      <div class="ap-col"><h3>Deadliest foes</h3><ol class="ap-list">${foes || '<li class="losses-quiet">None yet.</li>'}</ol></div>
      <div class="ap-col"><h3>Classes that fall</h3><ol class="ap-list">${classes}</ol>
        <p class="losses-legend"><i class="key ap-first"></i>fell first <i class="key ap-later"></i>fell later · the average round they fell in</p></div>
    </div>
    ${whyHtml(a)}
    ${maps ? `<h3 class="ap-maps-head">Where they fell</h3><div class="ap-maps">${maps}</div>` : ''}
    <p class="losses-legend">From the ${plural(a.losses, 'loss', 'losses')} below that replayed. A dot is a hero down; touch one for who, when and to what.</p>`;
}

/** Each site's losses, newest first across them (each loss carries its `site`). */
export const mergeLosses = (bySite) => bySite.flatMap(([site, list]) => (Array.isArray(list) ? list : []).map((l) => ({ ...l, site }))).sort((a, b) => b.at - a.at);

const options = (list, all) => `<option value="">${all}</option>${list.map(([v, label]) => `<option value="${esc(v)}">${esc(label)}</option>`).join('')}`;
const segment = (name, list, value) => `<div class="seg" role="radiogroup" data-seg="${name}">${list.map(([v, label]) => `<button type="button" role="radio" aria-checked="${v === value}" data-v="${v}">${label}</button>`).join('')}</div>`;

export function showLosses() {
  document.title = 'Lost fights · Crypt Skirmish';
  const box = document.createElement('main');
  box.id = 'losses';
  box.innerHTML = `
    <header class="losses-head">
      <div>
        <h1>Lost fights</h1>
        <p class="losses-note">Real players’ defeats from the last 60 days, on GitHub Pages and itch.io, without names.</p>
      </div>
      <div class="losses-tools">
        ${segment('site', [['both', 'Both sites'], ['pages', SITE_NAMES.pages], ['itch', SITE_NAMES.itch]], 'both')}
        ${segment('days', [['7', '7 days'], ['30', '30 days'], ['90', '90 days']], '7')}
        <button type="button" class="keys-toggle" aria-expanded="false">Keys</button>
      </div>
    </header>
    <form class="losses-key" hidden>
      <p>Each site’s Worker has its own read key. They stay in this browser.</p>
      ${SITES.map((s) => `<label>${esc(s.name)} <input type="password" name="${s.id}" autocomplete="off" placeholder="${readKey(s) ? 'saved' : 'read key'}" /></label>`).join('')}
      <div class="key-buttons"><button type="submit" class="primary">Save</button><button type="button" class="losses-forget">Forget both</button></div>
    </form>
    <p class="losses-status" role="status"></p>
    <section class="losses-stats panel" hidden>
      <h2>Play stats</h2>
      <div class="stats-body"></div>
    </section>
    <section class="losses-trend panel" hidden>
      <h2>Losses over time</h2>
      <div class="trend-body"></div>
    </section>
    <section class="losses-summary panel" hidden>
      <h2>Where they fall</h2>
      <ol class="falls"></ol>
      <p class="losses-legend"><i class="key d-story"></i>Story <i class="key d-normal"></i>Normal <i class="key d-hard"></i>Hard · losses in the last <b>7</b> / 30 days, for the mode chosen below.</p>
    </section>
    <section class="losses-autopsy panel" hidden>
      <h2>Autopsy</h2>
      <div class="autopsy-body"></div>
    </section>
    <section class="losses-list" hidden>
      <div class="list-head">
        <h2>The fallen</h2>
        <div class="losses-filters">
          <label>Room <select name="room">${options(rooms, 'Every room')}</select></label>
          <label>Difficulty <select name="difficulty">${options(DIFFICULTIES, 'Any')}</select></label>
          <label>Mode <select name="mode">${options(MODES, 'Any')}</select></label>
          <button type="button" class="hide-seen" aria-pressed="false">Hide seen</button>
        </div>
      </div>
      <div class="loss-cards"></div>
      <button type="button" class="losses-more" hidden>Older losses</button>
    </section>`;
  document.body.append(box);
  hints(); // the data-hint cards: a hero's class and fall, a bar's counts, a loss's date

  const $ = (s) => box.querySelector(s);
  const form = $('.losses-key');
  const keysToggle = $('.keys-toggle');
  const filters = $('.losses-filters');
  const status = $('.losses-status');
  const list = $('.losses-list');
  const cards = $('.loss-cards');
  const more = $('.losses-more');
  const summary = $('.losses-summary');
  const stats = $('.losses-stats');
  const post = $('.losses-autopsy');
  const trend = $('.losses-trend');
  let stories = []; // [{ room, story }] of the cards replayed, for the autopsy
  const drawAutopsy = () => {
    post.querySelector('.autopsy-body').innerHTML = autopsyHtml(autopsy(stories));
    post.hidden = !stories.some((s) => s.story);
  };
  const pick = { site: 'both', days: '7' };
  const problems = new Map(); // a site's trouble, said in the status line
  let oldest = {};
  let full = {};
  let shown = [];
  let run = 0; // a newer load drops an older one's replays
  let triage = readTriage();
  const byTriage = (el) => shown.find((l) => triageId(l) === el.closest('[data-triage]')?.dataset.triage);
  const mark = (el, patch) => {
    const l = byTriage(el);
    if (!l) return;
    triage = setTriage(readTriage(), l, patch);
    writeTriage(triage);
    const m = triageOf(triage, l);
    const card = el.closest('.loss');
    card.classList.toggle('seen', m.seen);
    card.querySelector('.triage-seen')?.setAttribute('aria-pressed', String(m.seen));
  };
  cards.addEventListener('click', (ev) => {
    const b = ev.target.closest('.triage-seen');
    if (b) mark(b, { seen: b.getAttribute('aria-pressed') !== 'true' });
  });
  cards.addEventListener('change', (ev) => {
    if (ev.target.matches('.loss-note')) mark(ev.target, { note: ev.target.value, ...(ev.target.value.trim() ? { seen: true } : {}) });
  });
  const hideSeen = $('.hide-seen');
  hideSeen.addEventListener('click', () => {
    const on = hideSeen.getAttribute('aria-pressed') !== 'true';
    hideSeen.setAttribute('aria-pressed', String(on));
    cards.classList.toggle('hide-seen', on);
  });

  const active = () => SITES.filter((s) => readKey(s) && (pick.site === 'both' || pick.site === s.id));
  const say = () => {
    const out = [...problems.values()];
    if (!SITES.some(readKey)) out.unshift('Add a read key to see the losses.');
    status.textContent = out.join(' ');
  };
  async function call(site, path) {
    try {
      const res = await fetch(`${site.api}${path}`, { headers: { Authorization: `Bearer ${readKey(site)}` } });
      if (res.status === 401) {
        writeKey(site, '');
        problems.set(site.id, `${site.name}: that key wasn’t accepted.`);
        showKeys(true);
        return null;
      }
      if (!res.ok) { problems.set(site.id, `${site.name}: the Worker answered ${res.status}.`); return null; }
      return await res.json();
    } catch {
      problems.set(site.id, `${site.name}: couldn’t reach the Worker.`);
      return null;
    }
  }

  function showKeys(open) {
    form.hidden = !open;
    keysToggle.setAttribute('aria-expanded', String(open));
    for (const s of SITES) form.elements[s.id].placeholder = readKey(s) ? 'saved' : 'read key';
    if (open) form.querySelector('input').focus();
  }

  async function loadStats() {
    const sites = active();
    const days = Number(pick.days);
    const got = await Promise.all(sites.map(async (s) => {
      const [now, wide] = await Promise.all([call(s, `/tallies?days=${days}`), call(s, `/tallies?days=${days * 2}`)]);
      return now && { name: s.name, tallies: now.tallies ?? [], wider: wide?.tallies };
    }));
    const ok = got.filter(Boolean);
    if (!ok.length) return void (stats.hidden = true);
    const wider = ok.every((s) => s.wider) ? ok.flatMap((s) => s.wider) : undefined;
    stats.querySelector('.stats-body').innerHTML = statsHtml(ok.flatMap((s) => s.tallies), wider, ok);
    stats.querySelector('h2').textContent = `Play stats · last ${days} days`;
    stats.hidden = false;
  }

  async function loadTrend() {
    const days = Number(pick.days);
    const room = filters.querySelector('[name=room]').value;
    // Quietly: a Worker deployed before /days just leaves the chart out.
    const got = await Promise.all(active().map(async (s) => {
      try {
        const res = await fetch(`${s.api}/days?days=${days}`, { headers: { Authorization: `Bearer ${readKey(s)}` } });
        return res.ok ? (await res.json()).days ?? [] : null;
      } catch { return null; }
    }));
    const ok = got.filter(Boolean);
    if (!ok.length) return void (trend.hidden = true);
    const series = dailyFights(ok.flat(), days, room);
    trend.querySelector('.trend-body').innerHTML = trendHtml(series, changesIn(series, room));
    trend.querySelector('h2').textContent = `Losses over time · ${room ? `${roomName(room)} · ` : ''}last ${days} days`;
    trend.hidden = false;
  }

  async function loadSummary() {
    const q = new URLSearchParams();
    const mode = filters.querySelector('[name=mode]').value;
    if (mode) q.set('mode', mode);
    const got = await Promise.all(active().map((s) => call(s, `/summary?${q}`)));
    const rows = summaryRows(got.flatMap((g) => g?.rooms ?? []));
    summary.querySelector('.falls').innerHTML = summaryHtml(rows);
    summary.hidden = !rows.length;
  }

  async function loadLosses(append = false) {
    const mine = append ? run : ++run; // more of the same load keeps replaying what's above it
    const sites = active().filter((s) => !append || full[s.id]);
    const got = await Promise.all(sites.map(async (s) => {
      const q = new URLSearchParams({ limit: String(PAGE) });
      for (const sel of filters.querySelectorAll('select')) if (sel.value) q.set(sel.name, sel.value);
      if (append && oldest[s.id]) q.set('before', String(oldest[s.id]));
      const body = await call(s, `/losses?${q}`);
      const losses = body?.losses ?? [];
      oldest[s.id] = losses.at(-1)?.id ?? oldest[s.id];
      full[s.id] = losses.length >= PAGE;
      return [s.id, losses];
    }));
    if (mine !== run) return;
    const fresh = mergeLosses(got);
    if (!append) { shown = []; stories = []; cards.innerHTML = ''; drawAutopsy(); }
    const now = Date.now();
    const els = fresh.map((l) => {
      const holder = document.createElement('div');
      holder.innerHTML = lossCard(l, undefined, now, triageOf(triage, l));
      const el = holder.firstElementChild;
      cards.append(el);
      return [l, el];
    });
    shown.push(...fresh);
    list.hidden = !SITES.some(readKey);
    more.hidden = !Object.values(full).some(Boolean);
    if (!shown.length) cards.innerHTML = '<p class="losses-quiet">No lost fights here yet.</p>';
    say();
    // Replay each, one a moment, so the page stays responsive.
    for (const [l, el] of els) {
      await new Promise((r) => setTimeout(r, 0));
      if (mine !== run) return;
      const f = typeof l.code === 'string' && /^[\w-]+$/.test(l.code) ? await decodeFight(l.code) : null;
      const holder = document.createElement('div');
      const story = f ? lossStory(f) : null;
      holder.innerHTML = lossCard(l, story, now, triageOf(triage, l));
      el.replaceWith(holder.firstElementChild);
      stories.push({ room: l.room, story });
      if (stories.length % 8 === 0) drawAutopsy();
    }
    if (mine === run) drawAutopsy();
  }

  function loadAll() {
    problems.clear();
    oldest = {};
    full = {};
    say();
    if (!SITES.some(readKey)) { showKeys(true); stats.hidden = trend.hidden = summary.hidden = post.hidden = list.hidden = true; return; }
    loadStats();
    loadTrend();
    loadSummary();
    loadLosses().then(say);
  }

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    for (const s of SITES) {
      const v = form.elements[s.id].value.trim();
      if (v) writeKey(s, v);
    }
    form.reset();
    showKeys(false);
    loadAll();
  });
  $('.losses-forget').addEventListener('click', () => {
    for (const s of SITES) writeKey(s, '');
    location.reload();
  });
  keysToggle.addEventListener('click', () => showKeys(form.hidden));
  box.querySelector('.losses-tools').addEventListener('click', (ev) => {
    const b = ev.target.closest('.seg button');
    if (!b) return;
    const seg = b.parentElement;
    pick[seg.dataset.seg] = b.dataset.v;
    for (const x of seg.children) x.setAttribute('aria-checked', String(x === b));
    if (seg.dataset.seg === 'days') { problems.clear(); loadStats().then(say); loadTrend(); } else loadAll();
  });
  filters.addEventListener('change', (ev) => {
    problems.clear();
    loadLosses().then(say);
    if (ev.target.name === 'mode') loadSummary();
    if (ev.target.name === 'room') loadTrend();
  });
  more.addEventListener('click', () => loadLosses(true));
  box.addEventListener('click', (ev) => {
    const room = ev.target.closest('[data-room]')?.dataset.room;
    if (!room) return;
    filters.querySelector('[name=room]').value = room;
    problems.clear();
    loadLosses().then(say);
    loadTrend();
    list.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  loadAll();
}
