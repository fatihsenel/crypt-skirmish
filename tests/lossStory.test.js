import { describe, it, expect } from 'vitest';
import { Game } from '../src/game/combat.js';
import { applyCommand, monsterTurn, fightCheck } from '../src/game/replay.js';
import { seeded } from '../src/game/dice.js';
import { levelById } from '../src/game/maps.js';
import { NODES, newCampaign, runDifficulty } from '../src/game/campaign.js';
import { lossStory } from '../src/game/lossStory.js';

/** A fight the heroes lose: they only ever end their turns. */
function lostFight(node, seed) {
  const party = newCampaign('normal', {}).party;
  const game = new Game(levelById(NODES[node].level), { party, difficulty: runDifficulty('normal', 0), rng: seeded(seed) });
  const log = [];
  game.start();
  for (let turns = 0; !game.over && turns < 2000; turns++) {
    const u = game.current;
    if (u.team === 'monsters') {
      for (const s of monsterTurn(game, u)) void s;
      game.endTurn();
      continue;
    }
    if (applyCommand(game, { type: 'end' })?.ok) log.push({ type: 'end' });
  }
  return { node, seed, rules: game.rules, party, difficulty: 'normal', log, result: game.over, check: fightCheck(game), rounds: game.round };
}

describe('the story of a lost fight', () => {
  const f = lostFight('cistern', 77);

  it('is a loss to begin with', () => {
    expect(f.result).toBe('defeat');
  });

  it('tells the party, when each hero fell and to what', () => {
    const s = lossStory(f);
    expect(s.rounds).toBe(f.rounds);
    expect(s.party).toHaveLength(4);
    for (const h of s.party) {
      expect(h.cls).toMatch(/^[A-Z][a-z]+$/);
      expect(h.level).toBe(3);
      expect(typeof h.code).toBe('string');
      expect(h.fell).toBeGreaterThanOrEqual(1);
      expect(h.fell).toBeLessThanOrEqual(f.rounds);
    }
    const felled = Object.values(s.killers).reduce((n, k) => n + k, 0);
    expect(felled).toBe(4);
    for (const name of Object.keys(s.killers)) expect(name).not.toMatch(/\d$/); // "Goblin", not "Goblin 2"
    expect(s.foes.total).toBeGreaterThan(0);
    expect(s.foes.left).toBeGreaterThan(0);
    expect(s.foes.hp).toBeGreaterThan(0);
    expect(s.foes.hp).toBeLessThanOrEqual(1);
  });

  it('is null for a record that no longer replays', () => {
    expect(lossStory({ ...f, check: 'nope' })).toBeNull();
    expect(lossStory(null)).toBeNull();
  });
});
