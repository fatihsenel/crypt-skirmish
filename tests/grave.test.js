import { describe, it, expect } from 'vitest';
import { Game } from '../src/game/combat.js';
import { RULES } from '../src/game/elites.js';
import { seeded } from '../src/game/dice.js';
import { levelById } from '../src/game/maps.js';
import { newCampaign, newGamePlus, HERO_CODES, recordDefeat, parseSave, serialize } from '../src/game/campaign.js';
import { completeFight } from '../src/game/settle.js';
import { livingCodes, raiseCost, canRaise, raiseHero, canRecruit, recruitHero, RECRUIT_NAMES } from '../src/game/grave.js';
import { heroUnit, XP_LEVELS } from '../src/game/campaign.js';
import { cleanParty } from '../src/game/fightLink.js';

const heroSlots = (game) => game.units.filter((u) => u.team === 'heroes' && !u.corpse).map((u) => u.slot);

describe('Grave mode: a fight', () => {
  it('a party record with dead builds no unit for that slot', () => {
    const party = structuredClone(newCampaign('normal').party);
    party.R.dead = { room: 'crypt', round: 2, by: 'g' };
    const game = new Game(levelById('crypt'), { party, rng: seeded(1), rules: RULES });
    expect(heroSlots(game).sort()).toEqual(HERO_CODES.filter((c) => c !== 'R').sort());
  });

  it('cleanParty keeps dead', () => {
    const party = newCampaign('normal').party;
    expect(cleanParty({ ...party, R: { ...party.R, dead: { room: 'x' } } }).R.dead).toBe(true);
    expect('dead' in cleanParty(party).R).toBe(false);
  });
});

/** A fight as completeFight and recordDefeat see it, with `dead` heroes slain and `down` ones dying. */
const fought = (state, { dead = [], down = [], rules = RULES } = {}) => ({
  partyState: () => Object.fromEntries(HERO_CODES.map((c) => [c, { hp: dead.includes(c) || down.includes(c) ? 0 : state.party[c].hp, slots: { ...state.party[c].slots }, alive: !dead.includes(c) && !down.includes(c) }])),
  xpEarned: () => 3000,
  found: [],
  grid: { chests: new Map() },
  units: HERO_CODES.map((c) => ({ team: 'heroes', slot: c, name: `Hero ${c}`, alive: !dead.includes(c) && !down.includes(c), dying: down.includes(c) ? { successes: 0, failures: 1, stable: false } : null })),
  blows: dead.map((c) => ({ to: `Hero ${c}`, code: 'g', down: true })),
  log: [],
  round: 4,
  rules,
  stats: {},
  over: 'victory',
});
const grave = () => {
  const s = newCampaign('normal', {}, {}, { grave: true });
  s.party.R.items = ['cloakProtection'];
  s.party.R.potions = 2;
  return s;
};

describe('Grave mode: between fights', () => {
  it('completeFight keeps a dead hero dead', () => {
    const before = grave();
    const { state } = completeFight(before, 'crypt', fought(before, { dead: ['R'] }));
    expect(state.party.R.dead).toEqual({ room: 'crypt', round: 4, by: 'g' });
    expect(state.party.R.alive).toBe(false);
    expect(state.party.R.hp).toBe(0);
    expect(state.party.R.items).toEqual([]);
    expect(state.party.R.potions).toBe(0);
    expect(state.pack).toContain('cloakProtection');
    expect(HERO_CODES.filter((c) => c !== 'R').reduce((n, c) => n + state.party[c].potions, 0))
      .toBe(HERO_CODES.filter((c) => c !== 'R').reduce((n, c) => n + before.party[c].potions, 0) + 2);
    expect(state.fallen).toEqual([{ name: 'Wren', cls: 'Rogue', level: before.party.R.level, room: 'crypt', round: 4, by: 'g' }]);
    expect(state.party.R.level).toBe(before.party.R.level);
    expect(state.party.F.level).toBeGreaterThan(before.party.F.level);
  });

  it('a hero still dying when the fight is won gets up', () => {
    const before = grave();
    const { state } = completeFight(before, 'crypt', fought(before, { down: ['R'] }));
    expect(state.party.R.dead).toBeUndefined();
    expect(state.party.R.alive).toBe(true);
  });

  it('ordinary runs ignore deaths', () => {
    const before = newCampaign('normal');
    const { state } = completeFight(before, 'crypt', fought(before, { dead: ['R'] }));
    expect(state.party.R.dead).toBeUndefined();
    expect(state.party.R.alive).toBe(true);
    expect(state.fallen).toBeUndefined();
  });

  it('a fall under the first rules is never a death', () => {
    const before = grave();
    const { state } = completeFight(before, 'crypt', fought(before, { dead: ['R'], rules: 1 }));
    expect(state.party.R.dead).toBeUndefined();
  });

  it('a lost fight keeps its deaths', () => {
    const before = grave();
    const after = recordDefeat(before, { ...fought(before, { dead: ['R'] }), over: 'defeat' }, 'crypt');
    expect(after.party.R.dead.room).toBe('crypt');
    const retry = new Game(levelById('crypt'), { party: after.party, rng: seeded(2), rules: RULES });
    expect(heroSlots(retry)).not.toContain('R');
  });

  it('no one left ends the run', () => {
    const before = grave();
    const after = recordDefeat(before, { ...fought(before, { dead: HERO_CODES }), over: 'defeat' }, 'crypt');
    expect(livingCodes(after)).toEqual([]);
    expect(livingCodes(before)).toEqual(HERO_CODES);
  });

  it('parseSave keeps Grave mode and drops it from ordinary saves', () => {
    const before = grave();
    const { state } = completeFight(before, 'crypt', fought(before, { dead: ['R'] }));
    const back = parseSave(serialize(state));
    expect(back.grave).toBe(true);
    expect(back.fallen).toHaveLength(1);
    expect(back.raised).toBe(0);
    expect(back.party.R.dead.room).toBe('crypt');
    const plain = parseSave(serialize({ ...state, grave: 'yes' }));
    expect(plain.grave).toBeUndefined();
    expect(plain.fallen).toBeUndefined();
    expect(plain.party.R.dead).toBeUndefined();
  });

  it('New Game+ keeps Grave mode with everyone alive', () => {
    const before = grave();
    const { state } = completeFight(before, 'crypt', fought(before, { dead: ['R'] }));
    const next = newGamePlus({ ...state, done: true });
    expect(next.grave).toBe(true);
    expect(next.fallen).toEqual([]);
    expect(next.party.R.dead).toBeUndefined();
  });
});

/** A Grave run with R dead, standing at `at`, with `gold`. */
const widowed = (at = 'sanctum', gold = 500, over = {}) => {
  const before = grave();
  const { state } = completeFight(before, 'crypt', fought(before, { dead: ['R'] }));
  return { ...state, at, gold, ...over };
};

describe('Grave mode: raising and recruits', () => {
  it('raising costs 100 a time more, a quarter less with a temple', () => {
    expect(raiseCost(widowed())).toBe(100);
    expect(raiseCost(widowed('sanctum', 0, { raised: 1 }))).toBe(200);
    expect(raiseCost(widowed('sanctum', 0, { town: { smith: 0, temple: 1, library: 0 } }))).toBe(75);
    expect(raiseCost(widowed('sanctum', 0, { raised: 1, town: { smith: 0, temple: 2, library: 0 } }))).toBe(150);
  });

  it('the temple raises the dead at a long rest, at half HP with no slots', () => {
    const s = widowed('sanctum', 500);
    expect(canRaise(s, 'R')).toBeNull();
    const after = raiseHero(s, 'R');
    const max = heroUnit('R', after.party.R).maxHp;
    expect(after.party.R.dead).toBeUndefined();
    expect(after.party.R.alive).toBe(true);
    expect(after.party.R.hp).toBe(Math.ceil(max / 2));
    expect(Object.values(after.party.R.slots).every((n) => n === 0)).toBe(true);
    expect(after.gold).toBe(400);
    expect(after.raised).toBe(1);
    expect(s.party.R.dead).toBeDefined(); // the old state is untouched
  });

  it('raising is refused away from a long rest, without gold, for the living, or outside Grave mode', () => {
    expect(canRaise(widowed('warren'), 'R')).toBe('Only at a long rest');
    expect(canRaise(widowed('chapel'), 'R')).toBeNull();
    expect(canRaise(widowed('sanctum', 99), 'R')).toBe('Not enough gold');
    expect(canRaise(widowed(), 'F')).toBe('Not dead');
    expect(canRaise({ ...widowed(), grave: undefined }, 'R')).toBe('Not in Grave mode');
  });

  it('a recruit joins two levels below the party, never below the first level', () => {
    const low = recruitHero(widowed('warren', 0, { xp: 0 }), 'R', 'A', 'Mira');
    expect(low.party.R).toMatchObject({ cls: 'A', name: 'Mira', level: 3, alive: true, items: [] });
    expect(low.party.R.dead).toBeUndefined();
    expect(low.party.R.hp).toBe(heroUnit('R', low.party.R).maxHp);
    const high = recruitHero(widowed('warren', 0, { xp: XP_LEVELS[6] }), 'R', 'R', '');
    expect(high.party.R.level).toBe(4);
    expect(high.party.R.name).toBe(RECRUIT_NAMES.R[1 % RECRUIT_NAMES.R.length]);
    expect(high.party.R.cls).toBeUndefined();
  });

  it('a recruit catches up at the next level-up', () => {
    const s = recruitHero(widowed('warren', 0, { xp: XP_LEVELS[6] }), 'R', 'R', 'Mira');
    const { state } = completeFight(s, 'warren', fought(s));
    expect(state.party.R.level).toBe(state.party.F.level);
  });

  it('recruiting is refused for a class outside the slot or a living hero', () => {
    expect(canRecruit(widowed(), 'R', 'W')).toBe('Not a class for this place');
    expect(canRecruit(widowed(), 'F', 'F')).toBe('Not dead');
    expect(canRecruit(widowed(), 'R', 'M')).toBeNull();
  });
});

describe('Grave mode: Past runs', () => {
  it('history keeps grave and the fallen', async () => {
    const { runRecord } = await import('../src/game/history.js');
    const before = grave();
    const { state } = completeFight(before, 'crypt', fought(before, { dead: ['R'] }));
    const rec = runRecord(state, 'abandoned', 1);
    expect(rec.grave).toBe(true);
    expect(rec.fallen).toEqual([{ name: 'Wren', cls: 'Rogue', level: before.party.R.level, room: 'The Crypt Door' }]);
    const plain = runRecord(completeFight(newCampaign('normal'), 'crypt', fought(newCampaign('normal'))).state, 'abandoned', 1);
    expect(plain.grave).toBeUndefined();
    expect(plain.fallen).toBeUndefined();
  });

  it('a party lost in its first room is still remembered', async () => {
    const { runRecord } = await import('../src/game/history.js');
    const s = recordDefeat(grave(), { ...fought(grave(), { dead: HERO_CODES }), over: 'defeat' }, 'crypt');
    expect(runRecord(s, 'fallen', 1)?.result).toBe('fallen');
    expect(runRecord(s, 'abandoned', 1)).toBeNull();
  });
});
