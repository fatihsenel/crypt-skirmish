// Tests for RULES = 21: Mythic Raid Encounters (Phylactery Pillars), 3D Crypt Companions,
// and Hall of Legends Class Prestige Ranks.

import { describe, it, expect } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { MYTHIC_RAIDS, applyMythicRaid } from '../src/game/raids.js';
import { COMPANION_LIST } from '../src/game/companions.js';
import { prestigeFor } from '../src/game/legends.js';

describe('RULES = 21: Mythic Raids, 3D Crypt Companions & Class Prestige', () => {
  it('bumps RULES to at least 21 and defines 3 Mythic Raids + 4 Companions', () => {
    expect(RULES).toBeGreaterThanOrEqual(21);
    expect(MYTHIC_RAIDS).toHaveLength(3);
    expect(COMPANION_LIST).toHaveLength(4);
  });

  it('Phylactery Pillars halve Mythic Boss damage until shattered, then deal 3d6 backlash', () => {
    const raid = MYTHIC_RAIDS[0];
    const g = new Game(raid.arena, { rng: seeded(11), rules: 21, senses: false });
    applyMythicRaid(g, raid);
    const boss = g.units.find((u) => u.team === 'monsters' && u.boss);
    const hero = g.units.find((u) => u.slot === 'F');
    expect(g.hasActivePhylactery()).toBe(true);

    // Boss takes 50% reduced damage while Phylacteries stand
    const hp0 = boss.hp;
    g.applyDamage(boss, 20, hero);
    expect(hp0 - boss.hp).toBe(10);

    // Shatter both Phylacteries -> ward drops and boss suffers 3d6 arcane backlash
    const phyls = [...g.grid.props.values()].filter((p) => p.kind === 'phylactery');
    expect(phyls).toHaveLength(2);
    const hpBeforeBreak = boss.hp;
    for (const p of phyls) {
      hero.x = p.x; hero.z = p.z - 1;
      hero.actionUsed = false;
      const res = g.useShrine(hero, p.x, p.z);
      expect(res.ok).toBe(true);
    }
    expect(g.hasActivePhylactery()).toBe(false);
    expect(boss.hp).toBeLessThan(hpBeforeBreak);
  });

  it('3D Crypt Companion fires automatic round assist and Prestige adds permanent Max HP', () => {
    const raid = MYTHIC_RAIDS[0];
    const gPlain = new Game(raid.arena, { rng: seeded(5), rules: 21, senses: false });
    const gBuffed = new Game(raid.arena, {
      rng: seeded(5),
      rules: 21,
      senses: false,
      companion: 'emberDrake',
      prestige: { Fighter: 6 },
    });
    const fPlain = gPlain.units.find((u) => u.slot === 'F');
    const fBuffed = gBuffed.units.find((u) => u.slot === 'F');
    expect(fBuffed.maxHp).toBe(fPlain.maxHp + 6);

    const foe = gBuffed.units.find((u) => u.team === 'monsters');
    const foeHpBefore = foe.hp;
    const assist = gBuffed.companionTick();
    expect(assist?.companion).toBe('emberDrake');
    expect(assist?.damage).toBeGreaterThan(0);
    expect(gBuffed.units.some((u) => u.team === 'monsters' && u.hp < u.maxHp) || foe.hp < foeHpBefore).toBe(true);

    expect(prestigeFor(0).rank).toBe(0);
    expect(prestigeFor(5).rank).toBe(1);
    expect(prestigeFor(100).rank).toBe(5);
    expect(prestigeFor(100).hpBonus).toBe(10);
  });
});
