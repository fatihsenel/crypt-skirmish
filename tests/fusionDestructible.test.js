import { describe, it, expect, beforeEach } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { LEVELS } from '../src/game/maps.js';
import { key } from '../src/game/grid.js';
import { seeded } from '../src/game/dice.js';
import {
  ALCHEMY_COMPONENTS,
  FUSION_RECIPES,
  FUSION_COST,
  findFusionRecipe,
  loadFusionState,
  craftFusion,
  toggleEquipFusion,
  applyFusionPassives,
} from '../src/game/relicFusion.js';
import { pickFragileBridges } from '../src/game/destructible.js';

function makeStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
  };
}

describe('Item 1: Relic Fusion & Cursed Tarot Alchemy Table', () => {
  beforeEach(() => {
    globalThis.localStorage = makeStorage();
  });

  it('defines 8 essences and 12 deterministic hybrid recipes (including Cursed Tarots)', () => {
    expect(Object.keys(ALCHEMY_COMPONENTS)).toHaveLength(8);
    expect(FUSION_RECIPES).toHaveLength(12);
    expect(findFusionRecipe('ember', 'frost')?.id).toBe('steamBurstBand');
    expect(findFusionRecipe('frost', 'ember')?.id).toBe('steamBurstBand'); // order-independent
    expect(findFusionRecipe('ember', 'cursed')?.cursed).toBe(true);
    expect(findFusionRecipe('ember', 'ember')).toBeNull();
  });

  it('crafts, persists, and equips up to 2 Mythic Hybrid Artifacts', () => {
    const fail = craftFusion('ember', 'cursed', 5);
    expect(fail.ok).toBe(false);

    const ok = craftFusion('ember', 'cursed', FUSION_COST + 10);
    expect(ok.ok).toBe(true);
    expect(ok.cost).toBe(FUSION_COST);
    expect(loadFusionState().crafted).toContain('brimstoneArcana');
    expect(loadFusionState().equipped).toContain('brimstoneArcana');

    // Equip a 3rd crafted hybrid -> caps at 2 equipped
    craftFusion('frost', 'thorn', FUSION_COST);
    toggleEquipFusion('glacialBulwark');
    expect(loadFusionState().equipped.length).toBeLessThanOrEqual(2);
  });

  it('applies equipped Mythic Hybrid combat passives to a live Game', () => {
    const g = new Game(LEVELS[0], { rng: seeded(7), rules: RULES });
    g.start();
    const fighter = g.units.find((u) => u.slot === 'F');
    const acBefore = fighter.ac;
    const momBefore = g.momentum;
    const res = applyFusionPassives(g, ['steamBurstBand', 'glacialBulwark']);
    expect(res.applied).toHaveLength(2);
    expect(fighter.ac).toBe(acBefore + 1);
    expect(fighter.tempHp).toBeGreaterThanOrEqual(8);
    expect(fighter.fusionDmgBonus).toBe(2);
    expect(g.momentum).toBeGreaterThanOrEqual(momBefore + 10);
  });
});

describe('Item 2: Destructible Arenas (Shattering Cover, Collapsing Bridges & Blast Craters)', () => {
  it('detects collapsible bridge tiles on chasm maps and collapses them into chasms', () => {
    const chasmLevel = LEVELS.find((l) => l.id === 'bridge') ?? LEVELS.find((l) => l.rows?.some((r) => r.includes('~'))) ?? LEVELS[0];
    const g = new Game(chasmLevel, { rng: seeded(19), rules: 27 });
    g.start();
    expect(pickFragileBridges(g.grid, g.units).length).toBeGreaterThan(0);
    expect(g.bridges.size).toBeGreaterThan(0);

    const firstKey = [...g.bridges][0];
    const [bx, bz] = firstKey.split(',').map(Number);
    const ev = g.collapseBridge(bx, bz, g.units[0]);
    expect(ev).toBeTruthy();
    expect(g.grid.chasms.has(firstKey)).toBe(true);
    expect(g.bridges.has(firstKey)).toBe(false);
  });

  it('carves blast craters as difficult terrain and shatters cover columns in AoE blasts', () => {
    const g = new Game(LEVELS[0], { rng: seeded(21), rules: 27 });
    g.start();
    const f = g.units.find((u) => u.slot === 'F');
    const spot = { x: f.x + 1, z: f.z };
    const k = key(spot.x, spot.z);
    g.grid.props.set(k, { x: spot.x, z: spot.z, kind: 'column', cover: 'half' });

    g.blastProps(f, [spot]);
    expect(g.grid.props.has(k)).toBe(false); // cover pillar destroyed
    expect(g.craters.has(k)).toBe(true);     // blast crater carved
    expect(g.rubble.has(k)).toBe(true);      // difficult terrain rubble added
  });

  it('keeps rules <= 26 historical replays completely unaffected', () => {
    const chasmLevel = LEVELS.find((l) => l.id === 'bridge') ?? LEVELS.find((l) => l.rows?.some((r) => r.includes('~'))) ?? LEVELS[0];
    const oldGame = new Game(chasmLevel, { rng: seeded(19), rules: 26 });
    oldGame.start();
    expect(oldGame.bridges.size).toBe(0);
    expect(oldGame.craters.size).toBe(0);
  });
});
