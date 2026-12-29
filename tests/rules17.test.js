import { describe, it, expect } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { key } from '../src/game/grid.js';
import { TALENT_TREES, defaultTalents, activeTalentsFor } from '../src/game/talents.js';
import { TRIALS_ARENA, HOUSE_GHOSTS, applyGhostOpponent } from '../src/game/trials.js';

const SHRINE_ROOM = {
  id: 'shrine-test',
  name: 'Shrine Test',
  rows: [
    '###########',
    '#F.W.R.C..#',
    '#.........#',
    '#.........#',
    '#....g.g..#',
    '#.........#',
    '###########',
  ],
  shrines: [
    ['floodgate', 2, 2],
    ['obelisk', 5, 2],
    ['shrine', 8, 2],
  ],
};

describe('RULES 17: Shrines, Floodgates, Talent Trees & Champion Trials', () => {
  it('bumps RULES to at least 17', () => {
    expect(RULES).toBeGreaterThanOrEqual(17);
  });

  it('Floodgate Lever floods nearby dry tiles with water (free interaction)', () => {
    const g = new Game(SHRINE_ROOM, { rng: seeded(1), rules: 17 });
    const f = g.units.find((u) => u.slot === 'F');
    f.x = 2; f.z = 1;
    expect(g.grid.water.size).toBe(0);
    const res = g.useShrine(f, 2, 2);
    expect(res.ok).toBe(true);
    expect(res.shrine).toBe('floodgate');
    expect(g.grid.water.size).toBeGreaterThanOrEqual(9);
    expect(f.interacted).toBe(true);
    // Cannot use twice
    expect(g.useShrine(f, 2, 2).ok).toBe(false);
  });

  it('Arcane Obelisk zaps enemies in sight for 2d6 lightning & Blood Shrine trades HP for a slot', () => {
    const g = new Game(SHRINE_ROOM, { rng: seeded(2), rules: 17 });
    const w = g.units.find((u) => u.slot === 'W');
    const [g1, g2] = g.units.filter((u) => u.team === 'monsters');
    g1.hp = 30; g1.maxHp = 30;
    g2.hp = 30; g2.maxHp = 30;
    w.x = 5; w.z = 1;
    const ob = g.useShrine(w, 5, 2);
    expect(ob.ok).toBe(true);
    expect(ob.saves.length).toBe(2);
    expect(g1.hp + g2.hp).toBeLessThan(60);

    // Blood Shrine: trades 25% HP for +1 1st-level slot (bonus action)
    const slotsBefore = w.slots[1];
    const hpBefore = w.hp;
    w.x = 8; w.z = 1;
    const bs = g.useShrine(w, 8, 2);
    expect(bs.ok).toBe(true);
    expect(w.hp).toBeLessThan(hpBefore);
    expect(w.slots[1]).toBe(slotsBefore + 1);
  });

  it('applies 3-Tier Hero Talent Trees cleanly at levels 3, 5, and 7', () => {
    const base = defaultTalents();
    expect(Object.keys(TALENT_TREES)).toEqual(['F', 'W', 'R', 'C']);
    expect(activeTalentsFor(base, 'F', 3)).toHaveLength(1);
    expect(activeTalentsFor(base, 'F', 5)).toHaveLength(2);
    expect(activeTalentsFor(base, 'F', 7)).toHaveLength(3);

    const custom = {
      F: ['shieldBash', 'aegisRiposte', 'unbreakable'],
      W: ['elementalMastery', 'arcaneSurge', 'manaShield'],
      R: ['fleetfoot', 'shadowReflex', 'lethalPrecision'],
      C: ['radiantAura', 'sanctuaryWard', 'beaconOfLife'],
    };
    const party = {
      F: { level: 7 }, W: { level: 7 }, R: { level: 7 }, C: { level: 7 },
    };
    const plain = new Game(SHRINE_ROOM, { rng: seeded(3), party, rules: 17, talents: null });
    const built = new Game(SHRINE_ROOM, { rng: seeded(3), party, rules: 17, talents: custom });

    const fPlain = plain.units.find((u) => u.slot === 'F');
    const fBuilt = built.units.find((u) => u.slot === 'F');
    expect(fBuilt.maxHp).toBe(fPlain.maxHp + 10);
    expect(built.acOf(fBuilt)).toBe(plain.acOf(fPlain) + 1);

    const wPlain = plain.units.find((u) => u.slot === 'W');
    const wBuilt = built.units.find((u) => u.slot === 'W');
    expect(built.spellDC(wBuilt)).toBe(plain.spellDC(wPlain) + 1);
    expect(wBuilt.slots[1]).toBe(wPlain.slots[1] + 1);
    expect(wBuilt.tempHp).toBe(8);

    const rPlain = plain.units.find((u) => u.slot === 'R');
    const rBuilt = built.units.find((u) => u.slot === 'R');
    expect(rBuilt.speed).toBe(rPlain.speed + 2);
    expect(rBuilt.critRange).toBe(19);
  });

  it('Champion Trials spawns a 4v4 rival Champion Ghost party in the Colosseum with shrines & kegs', () => {
    const g = new Game(TRIALS_ARENA, { rng: seeded(4), rules: 17 });
    applyGhostOpponent(g, HOUSE_GHOSTS[1]);
    const foes = g.units.filter((u) => u.team === 'monsters');
    expect(foes).toHaveLength(4);
    expect(foes[0].name).toContain('Rival');
    expect(g.grid.props.get(key(6, 5))?.kind).toBe('obelisk');
    expect(g.grid.props.get(key(2, 5))?.kind).toBe('floodgate');
    expect(g.grid.props.get(key(10, 5))?.kind).toBe('shrine');
    expect([...g.grid.props.values()].some((p) => p.kind === 'keg')).toBe(true);
  });
});
