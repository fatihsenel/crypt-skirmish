import { describe, it, expect } from 'vitest';
import { summaryRows, summaryHtml, statsHtml, mergeLosses, lossCard, ago, deathMap, autopsyHtml, dailyFights, trendHtml, changesIn, triageOf, setTriage } from '../src/ui/losses.js';

describe('the ?losses summary', () => {
  it('puts each room on one row, by difficulty, the most losses first', () => {
    const rows = summaryRows([
      { room: 'crypt', difficulty: 'normal', week: 1, month: 2 },
      { room: 'throne', difficulty: 'hard', week: 3, month: 9 },
      { room: 'throne', difficulty: 'story', week: 0, month: 1 },
      { room: 'crypt', difficulty: 'hard', week: 0, month: 0 },
    ]);
    expect(rows.map((r) => r.room)).toEqual(['throne', 'crypt']);
    expect(rows[0]).toMatchObject({ week: 3, month: 10, by: { hard: { week: 3, month: 9 }, story: { week: 0, month: 1 } } });
    expect(rows[0].by.normal).toBeUndefined();
    expect(rows[1]).toMatchObject({ week: 1, month: 2 });
  });

  it('breaks ties by the last 7 days, then by campaign order', () => {
    const rows = summaryRows([
      { room: 'throne', difficulty: 'hard', week: 1, month: 4 },
      { room: 'crypt', difficulty: 'hard', week: 2, month: 4 },
      { room: 'sanctum', difficulty: 'hard', week: 1, month: 4 },
    ]);
    expect(rows.map((r) => r.room)).toEqual(['crypt', 'sanctum', 'throne']);
  });

  it('copes with nothing and with junk', () => {
    expect(summaryRows([])).toEqual([]);
    expect(summaryRows(undefined)).toEqual([]);
    expect(summaryRows([{ room: 'x', difficulty: 'hard', week: '2', month: null }])).toEqual([]);
  });
});

describe('the ?losses play stats', () => {
  const rows = [
    { event: 'visit', prop: '', value: '', n: 12 },
    { event: 'run-start', prop: '', value: '', n: 4 },
    { event: 'fight-won', prop: '', value: '', n: 6 },
    { event: 'fight-won', prop: 'room', value: 'crypt', n: 6 },
    { event: 'fight-won', prop: 'input', value: 'touch', n: 6 },
    { event: 'fight-lost', prop: '', value: '', n: 2 },
    { event: 'fight-lost', prop: 'room', value: 'throne', n: 2 },
    { event: 'fight-lost', prop: 'input', value: 'mouse', n: 2 },
    { event: 'error', prop: '', value: '', n: 1 },
    { event: 'error', prop: 'browser', value: 'safari', n: 1 },
    { event: 'error', prop: 'at', value: 'main-x.js:2:5', n: 1 },
    { event: 'perf', prop: 'fps', value: '50+', n: 3 },
  ];

  it('shows the totals as tiles, each room with its loss rate, crashes and how they play', () => {
    const html = statsHtml(rows);
    expect(html).toMatch(/Visits<\/span><b class="tile-n">12<\/b>/);
    expect(html).toMatch(/Loss rate<\/span><b class="tile-n">25%<\/b>/);
    expect(html).not.toContain('tile-d'); // nothing to compare with
    expect(html).toMatch(/data-room="throne">The Weeping Throne<\/button><\/th><td>0<\/td><td>2<\/td><td>0<\/td><td class="rate">.*100%/);
    expect(html.indexOf('data-room="throne"')).toBeLessThan(html.indexOf('data-room="crypt"')); // the worst first
    expect(html).toContain('<b>Crashes</b> safari 1; at main-x.js:2:5 1');
    expect(html).toContain('touch 75%, mouse 25%');
    expect(html).toContain('50+ 100% (3 visits)');
  });

  it('marks each change from the days before, more losses as worse', () => {
    const vs = statsHtml(rows, [...rows, { event: 'visit', prop: '', value: '', n: 20 }, { event: 'fight-lost', prop: '', value: '', n: 5 }]);
    expect(vs).toMatch(/Visits<\/span><b class="tile-n">12<\/b><span class="tile-d bad">▼ 8<\/span>/);
    expect(vs).toMatch(/Fights lost<\/span><b class="tile-n">2<\/b><span class="tile-d good">▼ 3<\/span>/);
    expect(vs).toMatch(/Fights won<\/span><b class="tile-n">6<\/b><span class="tile-d good">▲ 6<\/span>/);
    expect(vs).toContain('the change from the same number of days before');
  });

  it('flags the rooms to tune, above the table and on their rows', () => {
    const busy = [['fight-won', 'cistern', 20], ['fight-lost', 'cistern', 30], ['fight-won', 'crypt', 80], ['fight-lost', 'crypt', 20]]
      .map(([event, value, n]) => ({ event, prop: 'room', value, n }));
    const html = statsHtml(busy);
    expect(html).toContain('Rooms to tune');
    expect(html.match(/class="tune-tag hard"/g)).toHaveLength(2); // the list's and the row's
    expect(html).toContain('60% of 50 fights lost');
    expect(html).toContain('the rest 20%');
    expect(statsHtml(busy.slice(2))).not.toContain('Rooms to tune');
    const back = statsHtml([...busy, { event: 'fight-won', prop: 'attempt', value: '2', n: 3 }, { event: 'fight-lost', prop: 'attempt', value: '1', n: 4 }]);
    expect(back).toContain('<b>Comebacks</b> 75% of rooms lost at the first go were tried again');
    expect(html).not.toContain('Comebacks');
  });

  it('splits the visits by site when both are read', () => {
    const html = statsHtml(rows, undefined, [{ name: 'GitHub Pages', tallies: rows }, { name: 'itch.io', tallies: [{ event: 'visit', prop: '', value: '', n: 3 }] }]);
    expect(html).toContain('<b>GitHub Pages</b> 12 visits · 8 fights');
    expect(html).toContain('<b>itch.io</b> 3 visits · 0 fights');
    expect(statsHtml(rows, undefined, [{ name: 'GitHub Pages', tallies: rows }])).not.toContain('by-site');
  });

  it('says so when nothing happened, and escapes what the Worker sends', () => {
    const empty = statsHtml([]);
    expect(empty).toContain('No fights ended.');
    expect(empty).not.toContain('Input');
    expect(statsHtml(undefined)).toMatch(/Visits<\/span><b class="tile-n">0<\/b>/);
    const odd = statsHtml([{ event: 'error', prop: '', value: '', n: 1 }, { event: 'error', prop: 'at', value: '<img src=x>', n: 1 }]);
    expect(odd).not.toContain('<img');
  });
});

describe('the ?losses page with both sites', () => {
  it('adds up a room’s losses from both Workers, difficulty by difficulty', () => {
    const rows = summaryRows([
      { room: 'crypt', difficulty: 'hard', week: 1, month: 2 },
      { room: 'crypt', difficulty: 'hard', week: 2, month: 3 }, // the itch Worker's
    ]);
    expect(rows[0]).toMatchObject({ week: 3, month: 5, by: { hard: { week: 3, month: 5 } } });
    expect(summaryHtml(rows)).toContain('<b>3</b> / 5');
    expect(summaryHtml(rows)).toContain('class="d-hard" style="width:100%"');
  });

  it('merges both sites’ losses, newest first, each with its site', () => {
    const list = mergeLosses([['pages', [{ id: 9, at: 100 }, { id: 8, at: 40 }]], ['itch', [{ id: 3, at: 70 }]], ['itch', null]]);
    expect(list.map((l) => [l.site, l.id])).toEqual([['pages', 9], ['itch', 3], ['pages', 8]]);
  });

  it('says how long ago', () => {
    const now = Date.UTC(2026, 11, 5, 12);
    expect(ago(now - 20_000, now)).toBe('just now');
    expect(ago(now - 12 * 60_000, now)).toBe('12 min ago');
    expect(ago(now - 3 * 3_600_000, now)).toBe('3 h ago');
    expect(ago(now - 86_400_000, now)).toBe('1 day ago');
  });

  const loss = { id: 1, at: Date.UTC(2026, 11, 5, 9), room: 'throne', difficulty: 'hard', tier: 1, mode: 'campaign', rounds: 9, code: 'abc_DEF-1', site: 'itch' };
  const story = {
    rounds: 9,
    party: [{ code: 'F', cls: 'Fighter', level: 4, color: 0x3b6fd8, fell: 5 }, { code: 'W', cls: 'Wizard', level: 4, color: 0x8b4fd6, fell: null }],
    killers: { Ghoul: 1, '<Bad>': 2 },
    foes: { total: 6, left: 2, hp: 0.25 },
  };

  it('draws a replayed loss as a card: party, falls, killers, foes and the replay', () => {
    const html = lossCard(loss, story, loss.at + 3_600_000);
    expect(html).toContain('The Weeping Throne');
    expect(html).toContain('itch.io');
    expect(html).toContain('hard +1');
    expect(html).toContain('1 h ago');
    expect(html).toContain('data-hint="Fighter 4, fell in round 5"');
    expect(html).toContain('<small>R5</small>');
    expect(html).toContain('data-hint="Wizard 4, still standing"');
    expect(html).toContain('Fell to <b>&#60;Bad&#62;</b> ×2, <b>Ghoul</b>'); // the most first, escaped
    expect(html).toContain('2 of 6 foes standing, 25% of their HP');
    expect(html).toContain('href="./#watch=abc_DEF-1"');
  });

  it('says when a loss is still replaying or no longer replays', () => {
    expect(lossCard(loss, undefined)).toContain('Replaying…');
    const old = lossCard(loss, null);
    expect(old).toContain('no longer replays');
    expect(old).not.toContain('#watch=');
    expect(lossCard({ ...loss, code: 'bad code!' }, story)).not.toContain('#watch=');
  });

  it('marks a card seen and keeps its note, escaped, whether or not it replays', () => {
    const html = lossCard(loss, story, loss.at, { seen: true, note: 'Ysolde <crit> again' });
    expect(html).toMatch(/<article class="loss d-hard seen"/);
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('value="Ysolde &#60;crit&#62; again"');
    expect(html).toContain('data-triage="itch:1"');
    const fresh = lossCard(loss, story, loss.at);
    expect(fresh).toContain('aria-pressed="false"');
    expect(fresh).not.toContain(' seen"');
    expect(lossCard(loss, null, loss.at, { seen: true, note: 'old' })).toContain('value="old"');
    expect(lossCard(loss, undefined, loss.at, { seen: true })).not.toContain('aria-pressed'); // replaying
  });

  it('keeps triage by site and loss, drops cleared marks and those past 90 days', () => {
    const now = loss.at + 1000;
    let t = setTriage({}, loss, { seen: true }, now);
    expect(triageOf(t, loss)).toEqual({ seen: true, note: '', at: loss.at });
    expect(triageOf(t, { ...loss, site: 'pages' })).toEqual({ seen: false, note: '' });
    t = setTriage(t, loss, { note: '  x '.repeat(100) }, now);
    expect(triageOf(t, loss).note.length).toBe(200);
    t = setTriage(t, loss, { seen: false, note: '' }, now);
    expect(t).toEqual({});
    t = setTriage({ 'pages:9': { seen: true, note: '', at: now - 91 * 86_400_000 } }, loss, { seen: true }, now);
    expect(Object.keys(t)).toEqual(['itch:1']);
    expect(triageOf('junk', loss)).toEqual({ seen: false, note: '' });
  });
});

describe('the autopsy', () => {
  const fall = (x, z, cls = 'Wizard', round = 2) => ({ x, z, cls, code: cls[0], color: 0x3355aa, round, by: 'Ghoul' });

  it('draws a room as its map, a dot where heroes fell, one a tile with their count', () => {
    const html = deathMap('cistern', [fall(2, 3), fall(2, 3, 'Fighter', 4), fall(9, 1)]);
    expect(html).toContain('viewBox="0 0 16 12"');
    expect(html.match(/class="fall-dot/g)).toHaveLength(2);
    expect(html).toContain('<b>2</b>');
    expect(html).toContain('left:'); // placed by percentage over the map
    expect(html).toMatch(/data-hint="[^"]*Wizard, round 2, to Ghoul/);
    expect(deathMap('nowhere', [fall(1, 1)])).toBe('');
  });

  it('shows the deadliest foes, the classes that fall, and a map a room', () => {
    const html = autopsyHtml({
      losses: 3,
      foes: [{ name: 'Ghoul', code: 'u', n: 5, rooms: ['cistern', 'crypt'] }, { name: 'Goblin', code: 'g', n: 2, rooms: ['crypt'] }],
      classes: [{ cls: 'Wizard', code: 'W', color: 0x3355aa, fell: 3, of: 3, first: 2, round: 1.7 }],
      rooms: [{ room: 'cistern', losses: 2, falls: [fall(2, 3)] }],
    });
    expect(html).toContain('Ghoul');
    expect(html).toMatch(/Ghoul[\s\S]*Goblin/); // the deadliest first
    expect(html).toContain('5 heroes');
    expect(html).toContain('2 rooms');
    expect(html).toContain('Wizard');
    expect(html).toContain('3 of 3');
    expect(html).toContain('first in 2');
    expect(html).toContain('round 1.7');
    expect(html).toContain('data-room="cistern"');
    expect(html).toContain('3 losses');
  });

  it('says so when nothing has replayed', () => {
    expect(autopsyHtml({ losses: 0, foes: [], classes: [], rooms: [] })).toContain('losses-quiet');
  });

  it('escapes what it shows', () => {
    const html = autopsyHtml({ losses: 1, foes: [{ name: '<b>x</b>', code: null, n: 1, rooms: ['crypt'] }], classes: [], rooms: [] });
    expect(html).not.toContain('<b>x</b>');
  });
});

describe('losses over time', () => {
  const rows = [
    { day: '2026-12-05', event: 'fight-lost', prop: '', value: '', n: 3 },
    { day: '2026-12-05', event: 'fight-won', prop: '', value: '', n: 9 },
    { day: '2026-12-05', event: 'fight-lost', prop: 'room', value: 'crypt', n: 2 },
    { day: '2026-12-03', event: 'fight-lost', prop: '', value: '', n: 1 },
    { day: '2026-12-03', event: 'fight-lost', prop: '', value: '', n: 4 }, // a second site's
    { day: '2026-11-01', event: 'fight-lost', prop: '', value: '', n: 50 }, // too long ago
  ];

  it('gives every day of the range, oldest first, the sites added up', () => {
    const d = dailyFights(rows, 4, '', '2026-12-05');
    expect(d.map((x) => x.day)).toEqual(['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(d.map((x) => x.lost)).toEqual([0, 5, 0, 3]);
    expect(d.map((x) => x.won)).toEqual([0, 0, 0, 9]);
  });

  it('counts one room alone when one is chosen', () => {
    const d = dailyFights(rows, 2, 'crypt', '2026-12-05');
    expect(d).toEqual([{ day: '2026-12-04', won: 0, lost: 0 }, { day: '2026-12-05', won: 0, lost: 2 }]);
  });

  it('copes with junk', () => {
    expect(dailyFights(undefined, 2, '', '2026-12-05').every((x) => !x.won && !x.lost)).toBe(true);
    expect(dailyFights([{ day: 'x', event: 'fight-lost', prop: '', value: '', n: 'many' }], 1, '', '2026-12-05')[0].lost).toBe(0);
  });

  it('draws a bar a day with what it holds, the totals and the loss rate', () => {
    const html = trendHtml(dailyFights(rows, 4, '', '2026-12-05'));
    expect(html.match(/class="trend-day/g)).toHaveLength(4);
    expect(html).toContain('8 lost');
    expect(html).toContain('47%'); // 8 of 17 fights
    expect(html).toMatch(/data-hint="[^"]*3 lost, 9 won \(25%\)/);
    expect(html).toContain('<polyline');
  });

  it('says so when no fight ended', () => {
    expect(trendHtml(dailyFights([], 7, '', '2026-12-05'))).toContain('losses-quiet');
  });

  it('marks the balance changes made in the chart\'s days, for every room or the one shown', () => {
    const list = [
      { day: '2026-12-03', room: null, text: 'Hard is harder' },
      { day: '2026-12-04', room: 'throne', text: 'Ysolde weakened' },
      { day: '2026-11-01', room: null, text: 'Too early' },
    ];
    const series = dailyFights(rows, 4, '', '2026-12-05');
    expect(changesIn(series, '', list).map((c) => c.text)).toEqual(['Hard is harder', 'Ysolde weakened']);
    expect(changesIn(series, 'throne', list).map((c) => c.text)).toEqual(['Hard is harder', 'Ysolde weakened']);
    expect(changesIn(series, 'cistern', list).map((c) => c.text)).toEqual(['Hard is harder']);
    const html = trendHtml(series, changesIn(series, '', list));
    expect(html.match(/class="trend-mark/g)).toHaveLength(2);
    expect(html).toMatch(/trend-mark[^>]*left:37\.50%[^>]*data-hint="[^"]*Hard is harder/);
    expect(html).toContain('balance change');
    expect(trendHtml(series)).not.toContain('trend-mark');
  });
});

describe('the autopsy: unused, arrival and dice', () => {
  const a = {
    losses: 4, foes: [], classes: [], rooms: [],
    unused: { potions: { parties: 3, n: 5 }, supplies: { parties: 0, n: 0 }, scrolls: { parties: 0, n: 0 }, slots: { parties: 2, n: 6, high: 1 }, secondWind: { parties: 1, n: 1 }, layOnHands: { parties: 0, n: 0 } },
    arrival: { hp: 0.62, hurt: 3, level: 3.5 },
    luck: { heroes: 9.1, foes: 11.6, unlucky: 2 },
  };

  it('lists what fallen heroes still had, by how many parties', () => {
    const html = autopsyHtml(a);
    expect(html).toContain('Unused when they fell');
    expect(html).toContain('Potions');
    expect(html).toContain('3 of 4 parties');
    expect(html).toContain('Spell slots');
    expect(html).toContain('1 with 3rd level or higher');
    expect(html).toContain('Second Wind');
    expect(html).not.toContain('Scrolls'); // none left
  });

  it('tells how they came in and how the dice fell', () => {
    const html = autopsyHtml(a);
    expect(html).toContain('62%');
    expect(html).toContain('3 of 4 came in hurt');
    expect(html).toContain('level 3.5');
    expect(html).toContain('9.1');
    expect(html).toContain('11.6');
    expect(html).toContain('2 unlucky');
  });

  it('still draws an autopsy without them', () => {
    expect(autopsyHtml({ losses: 1, foes: [], classes: [], rooms: [] })).not.toContain('Unused when they fell');
  });

  it('notes on a card how the party came in, its dice and what it fell with', () => {
    const story = {
      rounds: 5, killers: { Ghoul: 1 }, foes: { total: 2, left: 2, hp: 1 }, start: { hp: 0.5 },
      dice: { heroes: { n: 8, mean: 7.5 }, foes: { n: 9, mean: 13.2 } },
      party: [{ code: 'F', cls: 'Fighter', level: 3, color: 1, fell: 2, kept: { potions: 2, supplies: 0, scrolls: 0, slots: 3, top: 1, secondWind: true, layOnHands: 0 } }],
    };
    const html = lossCard({ id: 1, at: 0, room: 'crypt', difficulty: 'normal', mode: 'campaign', rounds: 5, code: 'abc', site: 'pages' }, story, 0);
    expect(html).toContain('came in at 50% HP');
    expect(html).toContain('d20s 7.5 against 13.2');
    expect(html).toContain('fell with 2 potions, 3 spell slots, Second Wind');
  });
});
