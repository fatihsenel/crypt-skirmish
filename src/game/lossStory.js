// What a lost fight's record tells once it's replayed (the ?losses page): the party, the round
// each hero fell in, where and to what, and how many foes were still standing. Pure rules: the
// same replay as replayOutcome, with the death events listened to. Null when it no longer
// replays. `autopsy` adds many of them up: the deadliest foes, the classes that fall, and where.

import { Game } from './combat.js';
import { replayFight, fightCheck } from './replay.js';
import { seeded } from './dice.js';
import { levelById } from './maps.js';
import { NODES, runDifficulty } from './campaign.js';

/** "Goblin 2" as "Goblin": one name a kind of foe. */
const kindOf = (u) => String(u?.name ?? 'something').replace(/\s+\d+$/, '');

/**
 * { rounds, party: [{ code, cls, level, color, fell, at, by, byCode }], killers: { name: heroes
 *   felled }, foes: { total, left, hp } } for a lost fight `f` (decodeFight's record), `fell` the
 * round a hero first went down (null if never), `at` its tile then, `by` and `byCode` the foe
 * that felled it, `hp` the share of the foes' hit points left.
 */
export function lossStory(f) {
  try {
    if (!f || !NODES[f.node]) return null;
    const game = new Game(levelById(NODES[f.node].level), { party: f.party, difficulty: runDifficulty(f.difficulty, f.tier ?? 0), rng: seeded(f.seed), relics: f.relics ?? [], rules: f.rules ?? 1, scout: f.scout ?? null });
    const fell = new Map();
    const killers = {};
    game.on('death', ({ unit, source }) => {
      if (unit.team !== 'heroes' || unit.servant || fell.has(unit)) return;
      const foe = source && source !== unit ? source : null;
      const by = foe ? kindOf(foe) : 'something';
      fell.set(unit, { round: game.round, at: { x: unit.x, z: unit.z }, by, byCode: foe?.code ?? null });
      killers[by] = (killers[by] ?? 0) + 1;
    });
    const r = replayFight(game, f.log);
    if (!r.ok || game.over !== f.result || fightCheck(game) !== f.check) return null;
    const heroes = game.units.filter((u) => u.team === 'heroes' && !u.servant);
    const foes = game.units.filter((u) => u.team === 'monsters' && !u.summoned);
    const standing = foes.filter((u) => u.alive);
    const max = foes.reduce((n, u) => n + (u.maxHp ?? 0), 0);
    return {
      rounds: game.round,
      party: heroes.map((u) => {
        const d = fell.get(u);
        return { code: u.code, cls: u.cls, level: u.level, color: u.color, fell: d?.round ?? null, at: d?.at ?? null, by: d?.by ?? null, byCode: d?.byCode ?? null };
      }),
      killers,
      foes: { total: foes.length, left: standing.length, hp: max ? standing.reduce((n, u) => n + Math.max(0, u.hp), 0) / max : 0 },
    };
  } catch {
    return null;
  }
}

/**
 * Many lost fights at once, `entries` [{ room, story }] (lossStory's, null ones left out):
 * { losses, foes: [{ name, code, n, rooms }] by heroes felled, classes: [{ cls, code, color,
 * fell, of, first, round }] (felled of in the party, first to fall, the average round) by how
 * often they fell first, rooms: [{ room, losses, falls: [{ x, z, cls, code, color, round, by }] }]
 * by falls }.
 */
export function autopsy(entries) {
  const foes = new Map();
  const classes = new Map();
  const rooms = new Map();
  let losses = 0;
  for (const { room, story } of entries) {
    if (!story) continue;
    losses++;
    const place = rooms.get(room) ?? { room, losses: 0, falls: [] };
    rooms.set(room, place);
    place.losses++;
    const firstRound = Math.min(...story.party.map((h) => h.fell ?? Infinity));
    for (const h of story.party) {
      const c = classes.get(h.cls) ?? { cls: h.cls, code: h.code, color: h.color, fell: 0, of: 0, first: 0, rounds: 0 };
      classes.set(h.cls, c);
      c.of++;
      if (!h.fell) continue;
      c.fell++;
      c.rounds += h.fell;
      if (h.fell === firstRound) c.first++;
      const by = h.by ?? 'something';
      const foe = foes.get(by) ?? { name: by, code: h.byCode ?? null, n: 0, rooms: new Set() };
      foes.set(by, foe);
      foe.n++;
      foe.rooms.add(room);
      if (h.at) place.falls.push({ x: h.at.x, z: h.at.z, cls: h.cls, code: h.code, color: h.color, round: h.fell, by });
    }
  }
  return {
    losses,
    foes: [...foes.values()].map((f) => ({ ...f, rooms: [...f.rooms] })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)),
    classes: [...classes.values()].map(({ rounds, ...c }) => ({ ...c, round: c.fell ? Math.round((rounds / c.fell) * 10) / 10 : null }))
      .sort((a, b) => b.first / b.of - a.first / a.of || b.fell / b.of - a.fell / a.of || a.cls.localeCompare(b.cls)),
    rooms: [...rooms.values()].filter((r) => r.falls.length).sort((a, b) => b.falls.length - a.falls.length || b.losses - a.losses),
  };
}
