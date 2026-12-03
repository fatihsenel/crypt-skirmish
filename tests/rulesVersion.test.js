import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { Game } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { levelById } from '../src/game/maps.js';
import { levelOf } from '../src/game/endless.js';
import { dailyCampaign } from '../src/game/daily.js';
import { DIFFICULTIES } from '../src/game/campaign.js';
import { replayFight, fightCheck } from '../src/game/replay.js';

// Whole fights recorded before the SRD rules (death saves, concentration, ghoul paralysis,
// long range, creatures giving cover) by scripts/v1-fixtures.mjs. Built with rules: 1 they
// must land exactly where they did, so old saves, replays and links still play back.
const FIGHTS = JSON.parse(readFileSync(new URL('./fixtures/v1-fights.json', import.meta.url), 'utf8'));

describe('fights recorded under the first rules', () => {
  for (const f of FIGHTS) {
    it(`replay ${f.room} (seed ${f.seed}) unchanged`, () => {
      const party = dailyCampaign({ level: f.level, classes: f.classes }).party;
      const g = new Game(levelById(f.room), { party, difficulty: DIFFICULTIES.normal, rng: seeded(f.seed), rules: 1 });
      const r = replayFight(g, f.log);
      expect(r.ok).toBe(true);
      expect(g.over).toBe(f.over);
      expect(fightCheck(g)).toBe(f.check);
      expect(g.rng()).toBe(f.next);
    });
  }
});

// Whole fights recorded under rules 5 by scripts/v5-fixtures.mjs: the rooms on two floors,
// acts four and five, and a generation 4 Endless floor. Rules 6 must leave them as they were.
const FIVE = JSON.parse(readFileSync(new URL('./fixtures/v5-fights.json', import.meta.url), 'utf8'));

describe('fights recorded under rules 5', () => {
  for (const f of FIVE) {
    it(`replay ${f.room} (seed ${f.seed}) unchanged`, () => {
      const party = dailyCampaign({ level: f.level, classes: f.classes }).party;
      const g = new Game(levelOf(f.room), { party, difficulty: DIFFICULTIES.normal, rng: seeded(f.seed), rules: 5 });
      const r = replayFight(g, f.log);
      expect(r.ok).toBe(true);
      expect(g.over).toBe(f.over);
      expect(fightCheck(g)).toBe(f.check);
      expect(g.rng()).toBe(f.next);
    });
  }
});

// Whole fights recorded under rules 6 by scripts/v6-fixtures.mjs: the Cistern's jelly, the dark
// Catacombs, the Warren's goblins, the Sunken Halls and generation 5 Endless floors.
const SIX = JSON.parse(readFileSync(new URL('./fixtures/v6-fights.json', import.meta.url), 'utf8'));

describe('fights recorded under rules 6', () => {
  for (const f of SIX) {
    it(`replay ${f.room} (seed ${f.seed}) unchanged`, () => {
      const party = dailyCampaign({ level: f.level, classes: f.classes }).party;
      const g = new Game(levelOf(f.room), { party, difficulty: DIFFICULTIES.normal, rng: seeded(f.seed), rules: 6 });
      const r = replayFight(g, f.log);
      expect(r.ok).toBe(true);
      expect(g.over).toBe(f.over);
      expect(fightCheck(g)).toBe(f.check);
      expect(g.rng()).toBe(f.next);
    });
  }
});

// Whole fights recorded under rules 7 by scripts/v7-fixtures.mjs: rooms with doors, traps, rats and
// skeletons, the cube's Sunken Halls, the dark Catacombs and generation 6 Endless floors.
const SEVEN = JSON.parse(readFileSync(new URL('./fixtures/v7-fights.json', import.meta.url), 'utf8'));

describe('fights recorded under rules 7', () => {
  for (const f of SEVEN) {
    it(`replay ${f.room} (seed ${f.seed}) unchanged`, () => {
      const party = dailyCampaign({ level: f.level, classes: f.classes }).party;
      const g = new Game(levelOf(f.room), { party, difficulty: DIFFICULTIES.normal, rng: seeded(f.seed), rules: 7 });
      const r = replayFight(g, f.log);
      expect(r.ok).toBe(true);
      expect(g.over).toBe(f.over);
      expect(fightCheck(g)).toBe(f.check);
      expect(g.rng()).toBe(f.next);
    });
  }
});

// Whole fights recorded under rules 8 by scripts/v8-fixtures.mjs: the rooms rules 9 changes (the
// Warren's gong, the Larder's prisoner, the Catacombs' hold-out, the secret doors, the Halls), a
// Warlock's and a Sorcerer's party and generation 7 Endless floors.
const EIGHT = JSON.parse(readFileSync(new URL('./fixtures/v8-fights.json', import.meta.url), 'utf8'));

describe('fights recorded under rules 8', () => {
  for (const f of EIGHT) {
    it(`replay ${f.room} (seed ${f.seed}) unchanged`, () => {
      const party = dailyCampaign({ level: f.level, classes: f.classes }).party;
      const g = new Game(levelOf(f.room), { party, difficulty: DIFFICULTIES.normal, rng: seeded(f.seed), rules: 8 });
      const r = replayFight(g, f.log);
      expect(r.ok).toBe(true);
      expect(g.over).toBe(f.over);
      expect(fightCheck(g)).toBe(f.check);
      expect(g.rng()).toBe(f.next);
    });
  }
});

// Whole fights recorded under rules 9 by scripts/v9-fixtures.mjs: the bosses rules 10 gives lair
// actions, a Wizard and a Sorcerer against Morvath, the rooms with pits and cracked ceilings, and
// generation 8 Endless floors.
const NINE = JSON.parse(readFileSync(new URL('./fixtures/v9-fights.json', import.meta.url), 'utf8'));

describe('fights recorded under rules 9', () => {
  for (const f of NINE) {
    it(`replay ${f.room} (seed ${f.seed}) unchanged`, () => {
      const party = dailyCampaign({ level: f.level, classes: f.classes }).party;
      const g = new Game(levelOf(f.room), { party, difficulty: DIFFICULTIES.normal, rng: seeded(f.seed), rules: 9 });
      const r = replayFight(g, f.log);
      expect(r.ok).toBe(true);
      expect(g.over).toBe(f.over);
      expect(fightCheck(g)).toBe(f.check);
      expect(g.rng()).toBe(f.next);
    });
  }
});

// Whole fights recorded under rules 10 by scripts/v10-fixtures.mjs: the rooms rules 11 gives high
// ground and new monsters, a Paladin and a Fighter (fighting styles), and Endless floors.
const TEN = JSON.parse(readFileSync(new URL('./fixtures/v10-fights.json', import.meta.url), 'utf8'));

describe('fights recorded under rules 10', () => {
  for (const f of TEN) {
    it(`replay ${f.room} (seed ${f.seed}) unchanged`, () => {
      const party = dailyCampaign({ level: f.level, classes: f.classes }).party;
      const g = new Game(levelOf(f.room), { party, difficulty: DIFFICULTIES.normal, rng: seeded(f.seed), rules: 10 });
      const r = replayFight(g, f.log);
      expect(r.ok).toBe(true);
      expect(g.over).toBe(f.over);
      expect(fightCheck(g)).toBe(f.check);
      expect(g.rng()).toBe(f.next);
    });
  }
});

// Whole fights recorded under rules 11 by scripts/v11-fixtures.mjs: the rooms rules 12 gives
// heights, cliffs and ladders, the crypt's ledge, a few others and an Endless floor.
const ELEVEN = JSON.parse(readFileSync(new URL('./fixtures/v11-fights.json', import.meta.url), 'utf8'));

describe('fights recorded under rules 11', () => {
  for (const f of ELEVEN) {
    it(`replay ${f.room} (seed ${f.seed}) unchanged`, () => {
      const party = dailyCampaign({ level: f.level, classes: f.classes }).party;
      const g = new Game(levelOf(f.room), { party, difficulty: DIFFICULTIES.normal, rng: seeded(f.seed), rules: 11 });
      const r = replayFight(g, f.log);
      expect(r.ok).toBe(true);
      expect(g.over).toBe(f.over);
      expect(fightCheck(g)).toBe(f.check);
      expect(g.rng()).toBe(f.next);
    });
  }
});

// Whole fights recorded under rules 12 by scripts/v12-fixtures.mjs, with every class: rules 13
// (the second paths) must leave them as they were.
const TWELVE = JSON.parse(readFileSync(new URL('./fixtures/v12-fights.json', import.meta.url), 'utf8'));

describe('fights recorded under rules 12', () => {
  for (const f of TWELVE) {
    it(`replay ${f.room} (seed ${f.seed}) unchanged`, () => {
      const party = dailyCampaign({ level: f.level, classes: f.classes }).party;
      const g = new Game(levelOf(f.room), { party, difficulty: DIFFICULTIES.normal, rng: seeded(f.seed), rules: 12 });
      const r = replayFight(g, f.log);
      expect(r.ok).toBe(true);
      expect(g.over).toBe(f.over);
      expect(fightCheck(g)).toBe(f.check);
      expect(g.rng()).toBe(f.next);
    });
  }
});

// Whole fights recorded under rules 14 by scripts/v14-fixtures.mjs, with the old code: rules 15
// (exhaustion, scouting, the Armory's fire and the Nest's and Icefall's falling ceilings) must leave them as they were.
const FOURTEEN = JSON.parse(readFileSync(new URL('./fixtures/v14-fights.json', import.meta.url), 'utf8'));

describe('fights recorded under rules 14', () => {
  for (const f of FOURTEEN) {
    it(`replay ${f.room} (seed ${f.seed}) unchanged`, () => {
      const party = dailyCampaign({ level: f.level, classes: f.classes }).party;
      const g = new Game(levelOf(f.room), { party, difficulty: DIFFICULTIES.normal, rng: seeded(f.seed), rules: 14 });
      const r = replayFight(g, f.log);
      expect(r.ok).toBe(true);
      expect(g.over).toBe(f.over);
      expect(fightCheck(g)).toBe(f.check);
      expect(g.rng()).toBe(f.next);
    });
  }
});

describe('the rules a fight began under', () => {
  it('ride with a saved record and a link', async () => {
    const { watchable } = await import('../src/game/history.js');
    const { encodeFight, decodeFight } = await import('../src/game/fightLink.js');
    const { RULES } = await import('../src/game/combat.js');
    const party = dailyCampaign({ level: 1, classes: {} }).party;
    const g = new Game(levelById('crypt'), { party, difficulty: DIFFICULTIES.normal, rng: seeded(5) });
    expect(g.rules).toBe(RULES);
    const base = { node: 'crypt', seed: 5, party, difficulty: 'normal', log: [{ type: 'end' }], result: 'defeat', check: 'x' };
    expect(watchable({ ...base, rules: 2 }).rules).toBe(2);
    expect(watchable(base).rules).toBeUndefined();
    expect((await decodeFight(await encodeFight({ ...base, rules: 2 }))).rules).toBe(2);
    expect((await decodeFight(await encodeFight(base))).rules).toBeUndefined();
  });
});
