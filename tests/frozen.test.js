import { describe, it, expect } from 'vitest';
import { Game, LAIR_DC, ICE_DC, ICEFALL_TARGETS } from '../src/game/combat.js';
import { LEVELS, levelById } from '../src/game/maps.js';
import { key } from '../src/game/grid.js';

/** A fight whose every die rolls `dice.r` (change it between steps). */
function fight(room, opts = {}) {
  const dice = { r: 0.5 };
  const g = new Game(room, { senses: false, rng: () => dice.r, ...opts });
  g.start();
  return { g, dice, hero: (cls) => g.units.find((u) => u.cls === cls), foe: (code) => g.units.find((u) => u.code === code) };
}
const turnOf = (g, u) => { while (g.current !== u) g.endTurn(); };
const toRound = (g, n) => { while (g.round < n && !g.over) g.endTurn(); };

describe('act six: the Frozen Deep', () => {
  it('black ice is difficult, and a DEX save on stepping onto it or the walker falls prone and stops', () => {
    const { g, dice, hero } = fight({ rows: ['##########', '#F.......#', '##########'], ice: [[3, 1, 5, 1]] });
    const f = hero('Fighter');
    turnOf(g, f);
    expect(g.moveCost(f)(3, 1, 2, 1)).toBe(2);
    dice.r = 0.01;
    const res = g.move(f, 4, 1);
    const slip = res.steps.find((s) => s.type === 'slip');
    expect(slip.result).toMatchObject({ ice: true, dc: ICE_DC, success: false });
    expect([f.x, f.z]).toEqual([3, 1]);
    expect(g.has(f, 'prone')).toBe(true);
  });

  it('a creature with Ice Walk crosses black ice as plain floor, and fliers pass over it', () => {
    const { g, foe } = fight({ rows: ['##########', '#F...O.E.#', '##########'], ice: [[2, 1, 4, 1]] });
    expect(g.moveCost(foe('O'))).toBe(null); // plain paths: nothing slows it
    expect(g.slippery(foe('O'), { x: 3, z: 1 })).toBe(false);
    expect(g.moveCost(foe('E'))).toBe(null);
  });

  it('a charged breath takes the whole Attack action: a cone, a save for half, then it must recharge', () => {
    const { g, dice, hero, foe } = fight({ rows: ['########', '#F.....#', '#OC....#', '########'] });
    const wolf = foe('O');
    turnOf(g, wolf);
    dice.r = 0.99; // every hero saves
    const res = g.attack(wolf, hero('Fighter'), wolf.attacks[0]);
    expect(res.breath.name).toBe('Cold Breath');
    expect(res.saves.map((s) => s.unit.cls)).toContain('Fighter');
    expect(res.saves.every((s) => s.success && s.damage === Math.floor(res.roll.total / 2))).toBe(true);
    expect([wolf.actionUsed, wolf.attacksLeft, wolf.spent.breath]).toEqual([true, 0, true]);
    expect(res.saves.some((s) => s.unit === wolf)).toBe(false); // it spares its own side
    // Its next turn: a d6 of 4 doesn't bring it back, so it bites.
    dice.r = 0.55;
    turnOf(g, hero('Fighter'));
    turnOf(g, wolf);
    expect(wolf.spent.breath).toBe(true);
    const bite = g.attack(wolf, hero('Fighter'), wolf.attacks[0]);
    expect(bite.breath).toBeUndefined();
  });

  it('a breath brings a cracked ceiling in its cone down (the Icefall’s icicles)', () => {
    const { g, hero, foe } = fight({ rows: ['########', '#GF....#', '#......#', '########'], ceilings: [[3, 1]] });
    turnOf(g, foe('G'));
    const res = g.attack(foe('G'), hero('Fighter'), foe('G').attacks[0]);
    expect(res.caveIns?.length).toBe(1);
    expect(g.rubble.has(key(3, 1))).toBe(true);
  });

  it('Skarnvald’s ice falls every other round on up to three heroes she can see, a DEX save for half', () => {
    const { g, dice } = fight({ rows: ['##########', '#FR.....V#', '#WC......#', '##########'] });
    const seen = [];
    g.on('lair', (r) => seen.push(r));
    dice.r = 0.01;
    toRound(g, 2);
    expect(seen).toHaveLength(1);
    expect(seen[0].kind).toBe('icefall');
    expect(seen[0].saves).toHaveLength(ICEFALL_TARGETS);
    expect(seen[0].saves.every((s) => s.dc === LAIR_DC.icefall && !s.success && s.damage === seen[0].roll.total)).toBe(true);
    toRound(g, 3);
    expect(seen).toHaveLength(1);
  });

  it('only act six’s rooms have black ice, and each of its rooms starts with every monster placed', () => {
    expect(LEVELS.filter((l) => l.ice).map((l) => l.id)).toEqual(['rimegate', 'icefall', 'hoard']);
    for (const id of ['rimegate', 'icefall', 'hoard']) {
      const g = new Game(levelById(id), { senses: false, rng: () => 0.5 });
      expect(g.frozen.size).toBeGreaterThan(0);
      expect(g.units.filter((u) => u.team === 'monsters').length).toBeGreaterThan(2);
    }
  });
});
