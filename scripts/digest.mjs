// The weekly digest: the last 7 days of play stats (the loss-replay Worker's /tallies, a count
// of each event by day) and stored losses (its /summary) as a short Markdown report.
// `npm run digest` prints it; `npm run digest -- --out file.md` also saves it.
//
// Keys, from the environment only: LOSS_READ_KEY (the Worker's READ_KEY) and, optionally,
// ITCH_READ_KEY (the itch.io build's Worker: its numbers are added in, with a table by site) and
// UMAMI_API_KEY (Umami Cloud › Settings › API keys) for visitors, page views and referrers. It runs every Monday in
// GitHub Actions (.github/workflows/digest.yml), with the key as a repository secret.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readTallies, roomName, pct, sum, ranked, shares, comebackText, WORKERS, SITE_NAMES, UMAMI_WEBSITES } from '../src/tallies.js';

/** A room to tune (tallies.js's toTune) as a line. */
const tuneLine = (f) => (f.why === 'hard'
  ? `To tune: ${roomName(f.id)}, too hard: ${Math.round(f.rate * 100)}% of ${f.fights} fights lost, the rest ${Math.round(f.rest * 100)}%.`
  : `To tune: ${roomName(f.id)}, often left: left half-way in ${Math.round(f.rate * 100)}% of ${f.fights} fights, the rest ${Math.round(f.rest * 100)}%.`);

const DAY = 86_400_000;
const UMAMI = 'https://api.umami.is/v1';

/** The read key, from the environment. */
export const readKeys = (env) => ({ losses: env.LOSS_READ_KEY || null, itch: env.ITCH_READ_KEY || null, umami: env.UMAMI_API_KEY || null });

/** Umami's hostnames as the two sites (the itch.io frame's hosts as itch.io). */
const siteOf = (host) => (host === 'fatihsenel.github.io' ? SITE_NAMES.pages : /(^|\.)itch\.zone$/.test(host) ? SITE_NAMES.itch : host);

/** A number from Umami's stats, which some versions give as { value, prev }. */
const num = (v) => (typeof v === 'number' ? v : typeof v?.value === 'number' ? v.value : 0);

/** Umami's side of the week (only with its key): visitors, page views and where they came from,
 * from both sites' websites. GitHub Pages' is needed; itch.io's is added when it answers. */
async function umamiLines({ fetch, key, now }) {
  if (!key) return [];
  const read = async (site) => {
    const get = async (path, params = {}) => {
      const query = new URLSearchParams({ startAt: String(now - 7 * DAY), endAt: String(now), ...params });
      const res = await fetch(`${UMAMI}/websites/${UMAMI_WEBSITES[site]}/${path}?${query}`, { headers: { 'x-umami-api-key': key, Accept: 'application/json' } }).catch(() => null);
      if (!res?.ok) throw new Error(res ? `Umami refused the key (${res.status})` : 'Couldn’t reach Umami');
      return res.json();
    };
    return {
      stats: await get('stats'),
      from: (await get('metrics', { type: 'referrer', limit: '5' })) ?? [],
      hosts: (await get('metrics', { type: 'hostname', limit: '10' })) ?? [],
    };
  };
  const lines = ['## Visitors (Umami)', ''];
  try {
    const sites = [await read('pages')];
    const itch = await read('itch').catch((error) => error);
    if (itch instanceof Error) lines.push(`itch.io: ${itch.message}, so its visitors are left out.`);
    else sites.push(itch);
    const total = (k) => sites.reduce((n, s) => n + num(s.stats[k]), 0);
    const v = total('visitors');
    lines.push(`${v} visitor${v === 1 ? '' : 's'}, ${total('visits')} visits, ${total('pageviews')} page views.`);
    const from = {};
    for (const r of sites.flatMap((s) => s.from)) from[r.x || '(direct)'] = (from[r.x || '(direct)'] ?? 0) + num(r.y);
    if (Object.keys(from).length) lines.push(`Came from: ${ranked(Object.fromEntries(Object.entries(from).sort((a, b) => b[1] - a[1]).slice(0, 5)))}.`);
    const bySite = {};
    for (const r of sites.flatMap((s) => s.hosts)) if (r?.x) bySite[siteOf(r.x)] = (bySite[siteOf(r.x)] ?? 0) + num(r.y);
    if (Object.keys(bySite).length) lines.push(`By site: ${ranked(bySite)}.`);
  } catch (error) {
    lines.push(`${error.message}: left out.`);
  }
  return ['', ...lines];
}

/** The report for the 7 days to `now`. `fetch` is the network (a stand-in in tests). */
export async function buildDigest({ fetch, keys, now = Date.now() }) {
  const out = [`# Crypt Skirmish: the week to ${new Date(now).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}`, ''];
  const umami = await umamiLines({ fetch, key: keys.umami, now });
  if (!keys.losses) return `${[...out, 'No read key (LOSS_READ_KEY): the Worker’s numbers left out.', ...umami].join('\n').trim()}\n`;
  const reader = (api, key) => async (path) => {
    const res = await fetch(`${api}${path}`, { headers: { Authorization: `Bearer ${key}` } }).catch(() => null);
    if (!res?.ok) return { error: res ? `The Worker refused the read key (${res.status})` : 'Couldn’t reach the Worker' };
    return { body: await res.json() };
  };
  const worker = reader(WORKERS.pages, keys.losses);
  // The itch.io build's Worker, with its own key: its numbers are added to GitHub Pages'.
  const itchWorker = keys.itch ? reader(WORKERS.itch, keys.itch) : null;
  const week = (w) => (w ? Promise.all([w('/tallies?days=7'), w('/tallies?days=14')]) : [null, null]);

  // --- Play stats (tallies) ---
  const [[tallies, fortnight], [itchWeek, itchFortnight]] = await Promise.all([week(worker), week(itchWorker)]);
  if (tallies.error) out.push(`${tallies.error}: play stats left out.`, '');
  else {
    const itchOk = itchWeek && !itchWeek.error;
    const both = (a, b) => [...(a?.body?.tallies ?? []), ...(itchOk ? b?.body?.tallies ?? [] : [])];
    const t = readTallies(both(tallies, itchWeek), fortnight.body && (!itchOk || itchFortnight.body) ? both(fortnight, itchFortnight) : undefined);
    const e = t.count;
    const c = t.change;
    const { inputs, perf } = t;

    if (fortnight.body) out.push('In brackets: the change from the week before.', '');
    out.push(`${c('visit')} visits, ${t.returning} from players who had played before.`);
    out.push(`${c('run-start')} runs started, ${c('run-continue')} continued, ${c('campaign-won')} campaigns won, ${c('daily-start')} dailies started.`, '');
    if (itchWeek?.error) out.push(`itch.io: ${itchWeek.error.replace(/^The/, 'the')}, so only GitHub Pages is counted.`, '');
    if (itchOk) {
      out.push('## By site', '', '| Site | Visits | Runs started | Fights won | Fights lost | Campaigns won | Crashes |', '|---|---|---|---|---|---|---|');
      for (const [name, w, f] of [[SITE_NAMES.pages, tallies, fortnight], [SITE_NAMES.itch, itchWeek, itchFortnight]]) {
        const s = readTallies(w.body.tallies, f?.body?.tallies);
        out.push(`| ${name} | ${['visit', 'run-start', 'fight-won', 'fight-lost', 'campaign-won', 'error'].map(s.change).join(' | ')} |`);
      }
      out.push('');
    }

    out.push('## Rooms', '');
    if (e('fight-won') + e('fight-lost') === 0) out.push('No fights ended this week.', '');
    else {
      out.push(`${e('fight-won') + e('fight-lost')} fights ended: ${c('fight-won')} won, ${c('fight-lost')} lost; ${c('fight-left')} left half-way.`, '');
      out.push('| Room | Won | Lost | Left | Loss rate |', '|---|---|---|---|---|');
      for (const r of t.rooms) out.push(`| ${roomName(r.id)} | ${r.won} | ${r.lost} | ${r.left} | ${r.won + r.lost ? pct(r.lost, r.won + r.lost) : '–'} |`);
      const { worst } = t;
      if (worst) out.push('', `Worst room: ${roomName(worst.id)}, ${worst.lost} of ${worst.won + worst.lost} fights lost (${pct(worst.lost, worst.won + worst.lost)}).`);
      if (t.tune.length) out.push('', ...t.tune.map(tuneLine));
      if (t.comebacks) out.push('', `Comebacks (campaign rooms): ${comebackText(t.comebacks)}`);
      out.push('');
    }

    out.push('## Crashes', '');
    out.push(e('error') ? `${c('error')} crashes: ${ranked(t.values('error', 'browser'))}. Where: ${ranked(t.values('error', 'at'))}.` : 'No crashes.', '');

    out.push('## How they play', '');
    if (sum(inputs)) out.push(`Input: ${shares(inputs)}.`);
    if (t.falls.heroes + t.falls.foes) out.push(`Chasms: ${t.falls.heroes} heroes fell, ${t.falls.foes} foes were sent over.`);
    if (t.tumbles.heroes + t.tumbles.foes) out.push(`Stairs: ${t.tumbles.foes} foes pushed down, ${t.tumbles.heroes} heroes thrown down.`);
    if (sum(perf)) out.push(`Frame rate: ${shares(perf)} (${sum(perf)} visits).`);
    if (!sum(inputs) && !sum(perf)) out.push('Nothing recorded yet.');
    out.push('');
  }

  // --- Stored losses ---
  out.push('## Loss replays', '');
  const [summary, itchSummary] = await Promise.all([worker('/summary'), itchWorker?.('/summary')]);
  if (summary.error) out.push(`${summary.error}.`);
  else {
    const byRoom = {};
    for (const r of [...(summary.body.rooms ?? []), ...(itchSummary?.body?.rooms ?? [])]) byRoom[r.room] = (byRoom[r.room] ?? 0) + (r.week ?? 0);
    const total = sum(byRoom);
    const [top] = Object.entries(byRoom).sort((a, b) => b[1] - a[1]);
    out.push(total ? `${total} losses stored, most in ${roomName(top[0])} (${top[1]}). Watch them: https://fatihsenel.github.io/crypt-skirmish/?losses` : 'No losses stored.');
  }
  out.push(...umami);
  return `${out.join('\n').trim()}\n`;
}

// npm run digest [-- --out file.md]
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = await buildDigest({ fetch, keys: readKeys(process.env) });
  process.stdout.write(text);
  const at = process.argv.indexOf('--out');
  if (at > 0 && process.argv[at + 1]) writeFileSync(process.argv[at + 1], text);
}
