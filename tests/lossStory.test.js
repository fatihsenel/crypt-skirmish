import { describe, it, expect } from 'vitest';
import { Game } from '../src/game/combat.js';
import { applyCommand, monsterTurn, fightCheck } from '../src/game/replay.js';
import { seeded } from '../src/game/dice.js';
import { levelById } from '../src/game/maps.js';
import { NODES, newCampaign, runDifficulty } from '../src/game/campaign.js';
import { lossStory, autopsy } from '../src/game/lossStory.js';

/** A fight the heroes lose: they only ever end their turns. */
function lostFight(node, seed, hurt = false) {
  const party = newCampaign('normal', {}).party;
  if (hurt) for (const r of Object.values(party)) r.hp = Math.ceil(r.hp / 2);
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

describe('what a lost party left unused, how it arrived and its dice', () => {
  const f = lostFight('cistern', 77);
  const s = lossStory(f);

  it('notes what each hero still carried when they fell', () => {
    for (const h of s.party) {
      expect(h.kept).toMatchObject({ potions: expect.any(Number), slots: expect.any(Number), supplies: expect.any(Number), scrolls: expect.any(Number) });
    }
    // These heroes only ever end their turns: every potion and spell slot is still there.
    expect(s.party.reduce((n, h) => n + h.kept.potions, 0)).toBe(Object.values(f.party).reduce((n, r) => n + r.potions, 0));
    const cleric = s.party.find((h) => h.cls === 'Cleric'); // (the wizard's go on Shield, a reaction)
    expect(cleric.kept.slots).toBeGreaterThan(0);
    expect(cleric.kept.top).toBeGreaterThanOrEqual(1);
    expect(s.party.find((h) => h.cls === 'Fighter').kept.secondWind).toBe(true);
  });

  it('tells the HP the party came in with', () => {
    expect(s.start.hp).toBe(1);
    const hurt = lossStory(lostFight('cistern', 77, true));
    expect(hurt.start.hp).toBeGreaterThan(0.45);
    expect(hurt.start.hp).toBeLessThan(0.55);
  });

  it('tells the d20s each side rolled to hit', () => {
    expect(s.dice.foes.n).toBeGreaterThan(0);
    expect(s.dice.foes.mean).toBeGreaterThanOrEqual(1);
    expect(s.dice.foes.mean).toBeLessThanOrEqual(20);
    expect(s.dice.heroes.n).toBe(0); // they never swung
    expect(s.dice.heroes.mean).toBeNull();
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

describe('what the autopsy adds up beyond the falls', () => {
  const kept = (k = {}) => ({ potions: 0, supplies: 0, scrolls: 0, slots: 0, top: 0, secondWind: false, layOnHands: 0, ...k });
  const hero = (cls, fell, k, level = 3) => ({ code: cls[0], cls, level, color: 1, fell, at: fell ? { x: 1, z: 1 } : null, by: fell ? 'Ghoul' : null, byCode: 'u', kept: kept(k) });
  const story = (party, hp = 1, heroes = [0, null], foes = [0, null]) => ({
    rounds: 6, party, killers: {}, foes: { total: 3, left: 2, hp: 0.5 }, start: { hp },
    dice: { heroes: { n: heroes[0], mean: heroes[1] }, foes: { n: foes[0], mean: foes[1] } },
  });
  const a = autopsy([
    { room: 'crypt', story: story([hero('Fighter', 2, { potions: 1, secondWind: true }), hero('Wizard', 3, { slots: 3, top: 3 })], 0.5, [10, 7.5], [12, 13]) },
    { room: 'crypt', story: story([hero('Fighter', 4, { potions: 2 }, 4), hero('Wizard', null, { slots: 9, top: 3, potions: 5 }, 4)], 1, [10, 11], [10, 10]) },
  ]);

  it('counts the parties that fell with things unused, and how many', () => {
    expect(a.unused.potions).toEqual({ parties: 2, n: 3 }); // the standing wizard's 5 don't count
    expect(a.unused.slots).toEqual({ parties: 1, n: 3, high: 1 });
    expect(a.unused.secondWind).toEqual({ parties: 1, n: 1 });
    expect(a.unused.supplies).toEqual({ parties: 0, n: 0 });
  });

  it('tells how the parties came in: HP and level', () => {
    expect(a.arrival).toEqual({ hp: 0.75, hurt: 1, level: 3.5 });
  });

  it('weighs the dice: each side’s average d20 to hit, and the unlucky parties', () => {
    expect(a.luck.heroes).toBeCloseTo(9.25);
    expect(a.luck.foes).toBeCloseTo((12 * 13 + 10 * 10) / 22);
    expect(a.luck.unlucky).toBe(1); // 7.5 against 13, with enough rolls
  });
});

