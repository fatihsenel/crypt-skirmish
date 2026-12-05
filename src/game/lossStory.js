// What a lost fight's record tells once it's replayed (the ?losses page): the party, the round
// each hero fell in and to what, and how many foes were still standing. Pure rules: the same
// replay as replayOutcome, with the death events listened to. Null when it no longer replays.

import { Game } from './combat.js';
import { replayFight, fightCheck } from './replay.js';
import { seeded } from './dice.js';
import { levelById } from './maps.js';
import { NODES, runDifficulty } from './campaign.js';

/** "Goblin 2" as "Goblin": one name a kind of foe. */
const kindOf = (u) => String(u?.name ?? 'something').replace(/\s+\d+$/, '');

/**
 * { rounds, party: [{ code, cls, level, color, fell }], killers: { name: heroes felled },
 *   foes: { total, left, hp } } for a lost fight `f` (decodeFight's record), `fell` the round a
 * hero first went down (null if never), `hp` the share of the foes' hit points left.
 */
export function lossStory(f) {
  try {
    if (!f || !NODES[f.node]) return null;
    const game = new Game(levelById(NODES[f.node].level), { party: f.party, difficulty: runDifficulty(f.difficulty, f.tier ?? 0), rng: seeded(f.seed), relics: f.relics ?? [], rules: f.rules ?? 1, scout: f.scout ?? null });
    const fell = new Map();
    const killers = {};
    game.on('death', ({ unit, source }) => {
      if (unit.team !== 'heroes' || unit.servant || fell.has(unit)) return;
      fell.set(unit, game.round);
      const by = source && source !== unit ? kindOf(source) : 'something';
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
      party: heroes.map((u) => ({ code: u.code, cls: u.cls, level: u.level, color: u.color, fell: fell.get(u) ?? null })),
      killers,
      foes: { total: foes.length, left: standing.length, hp: max ? standing.reduce((n, u) => n + Math.max(0, u.hp), 0) / max : 0 },
    };
  } catch {
    return null;
  }
}
