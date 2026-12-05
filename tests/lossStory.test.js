import { describe, it, expect } from 'vitest';
import { Game } from '../src/game/combat.js';
import { applyCommand, monsterTurn, fightCheck } from '../src/game/replay.js';
import { seeded } from '../src/game/dice.js';
import { levelById } from '../src/game/maps.js';
import { NODES, newCampaign, runDifficulty } from '../src/game/campaign.js';
import { lossStory, autopsy } from '../src/game/lossStory.js';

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

  it('tells where each hero fell and to whom', () => {
    const s = lossStory(f);
    const rows = levelById(NODES.cistern.level).rows;
    for (const h of s.party) {
      expect(rows[h.at.z][h.at.x]).not.toBe('#');
      expect(Object.keys(s.killers)).toContain(h.by);
      expect(h.byCode).toMatch(/^[a-zA-Z]$/);
    }
  });
});

describe('the autopsy of many losses', () => {
  const hero = (cls, fell, by, x = 1, z = 1) => ({ code: cls[0], cls, level: 3, color: 0x123456, fell, at: fell ? { x, z } : null, by: fell ? by : null, byCode: fell ? 'g' : null });
  const story = (party) => ({ rounds: 5, party, killers: {}, foes: { total: 3, left: 2, hp: 0.5 } });
  const a = autopsy([
    { room: 'cistern', story: story([hero('Wizard', 1, 'Goblin', 2, 3), hero('Fighter', 4, 'Ogre'), hero('Cleric', 3, 'Goblin')]) },
    { room: 'crypt', story: story([hero('Wizard', 2, 'Goblin'), hero('Fighter', null), hero('Cleric', 5, 'Ogre')]) },
    { room: 'crypt', story: null },
  ]);

  it('counts only the losses that replayed', () => {
    expect(a.losses).toBe(2);
  });

  it('ranks the foes by heroes felled, with their rooms', () => {
    expect(a.foes[0]).toMatchObject({ name: 'Goblin', n: 3, code: 'g' });
    expect(a.foes[0].rooms.sort()).toEqual(['cistern', 'crypt']);
    expect(a.foes[1]).toMatchObject({ name: 'Ogre', n: 2 });
  });

  it('tells how often each class fell, fell first, and in which round', () => {
    const wiz = a.classes.find((c) => c.cls === 'Wizard');
    expect(wiz).toMatchObject({ fell: 2, of: 2, first: 2, round: 1.5 });
    const fig = a.classes.find((c) => c.cls === 'Fighter');
    expect(fig).toMatchObject({ fell: 1, of: 2, first: 0, round: 4 });
    expect(a.classes[0].cls).toBe('Wizard'); // the most often felled first
  });

  it('keeps where heroes fell, a room at a time, the most first', () => {
    expect(a.rooms.map((r) => r.room)).toEqual(['cistern', 'crypt']);
    expect(a.rooms[0]).toMatchObject({ losses: 1 });
    expect(a.rooms[0].falls).toHaveLength(3);
    expect(a.rooms[0].falls[0]).toMatchObject({ x: 2, z: 3, cls: 'Wizard', round: 1, by: 'Goblin' });
  });
});
