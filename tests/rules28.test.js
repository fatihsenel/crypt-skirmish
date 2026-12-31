import { describe, it, expect } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { levelById } from '../src/game/maps.js';
import { BOSS_LAIR_ACTIONS, lairActionForLevel, buildLairHazard } from '../src/game/lairActions.js';
import { CLASS_LIMIT_BREAKS, LIMIT_BREAK_COST, limitBreakFor, canUseLimitBreak, executeLimitBreak } from '../src/game/limitBreaks.js';

describe('Rules 28: Boss Lair Actions, 12 Class Limit Breaks & Interactive Dungeon Machinery', () => {
  it('bumps RULES to 28+ and defines signature Lair Actions for all 5 Act Bosses', () => {
    expect(RULES).toBeGreaterThanOrEqual(28);
    expect(Object.keys(BOSS_LAIR_ACTIONS)).toEqual(['sanctum', 'barrow', 'throne', 'tomb', 'hoard']);
    expect(lairActionForLevel('sanctum').id).toBe('necrotic-ritual');
    expect(lairActionForLevel('hoard').id).toBe('dragon-breath-lane');

    const g = new Game(levelById('sanctum'), { seed: 11, rules: 28 });
    const boss = g.units.find((u) => u.boss);
    const hero = g.units.find((u) => u.team === 'heroes' && u.alive);
    const hz = buildLairHazard(g.grid, boss, hero, 'sanctum');
    expect(hz).toBeTruthy();
    expect(hz.lair).toBe(true);
    expect(hz.name).toContain('Necrotic Ritual Circle');
    expect(hz.tiles.length).toBeGreaterThanOrEqual(4);
  });

  it('defines all 12 Class Signature Limit Breaks and executes them for 40% Momentum once per hero', () => {
    const allClasses = ['F', 'P', 'W', 'K', 'R', 'A', 'C', 'B', 'Z', 'S', 'M', 'D'];
    expect(Object.keys(CLASS_LIMIT_BREAKS).sort()).toEqual([...allClasses].sort());
    for (const c of allClasses) {
      expect(limitBreakFor({ clsCode: c }).name).toBeTruthy();
    }

    const g = new Game(levelById('crypt'), { seed: 5, rules: 28 });
    const hero = g.units.find((u) => u.team === 'heroes' && u.alive);
    g.momentum = LIMIT_BREAK_COST - 10;
    expect(canUseLimitBreak(g, hero)).toBe(false);

    g.momentum = 60;
    expect(canUseLimitBreak(g, hero)).toBe(true);
    const res = executeLimitBreak(g, hero);
    expect(res.ok).toBe(true);
    expect(res.hits.length).toBeGreaterThanOrEqual(1);
    expect(g.limitBreaksUsed.has(hero.id)).toBe(true);
    // Once per hero per fight
    expect(canUseLimitBreak(g, hero)).toBe(false);
  });

  it('places and triggers Spike Plates, Dungeon Levers & Secret Vault Walls under rules 28 without affecting rules 27', () => {
    const legacy = new Game(levelById('crypt'), { seed: 7, rules: 27 });
    expect(legacy.spikePlates.size).toBe(0);
    expect(legacy.lever).toBeNull();
    expect(legacy.secretWall).toBeNull();

    const g = new Game(levelById('crypt'), { seed: 7, rules: 28 });
    expect(g.spikePlates.size).toBeGreaterThan(0);
    expect(g.lever).toBeTruthy();
    expect(g.secretWall).toBeTruthy();

    // 1. Spike plate triggers damage & disarms
    const plate = [...g.spikePlates.values()][0];
    const foe = g.units.find((u) => u.team === 'monsters' && u.alive);
    const beforeHp = foe.hp;
    const trapEv = g.triggerSpikePlate(plate.x, plate.z, foe);
    expect(trapEv).toBeTruthy();
    expect(plate.armed).toBe(false);
    expect(foe.hp).toBeLessThan(beforeHp);

    // 2. Dungeon lever fires dart volley when a hero stands adjacent
    const hero = g.units.find((u) => u.team === 'heroes' && u.alive);
    hero.x = g.lever.x;
    hero.z = g.lever.z;
    const levRes = g.pullDungeonLever(hero);
    expect(levRes.ok).toBe(true);
    expect(g.lever.pulled).toBe(true);
    expect(levRes.hits.length).toBeGreaterThan(0);
    expect(g.pullDungeonLever(hero).ok).toBe(false);

    // 3. Cracked secret wall breaches for +35 gold & +25% Momentum
    const mBefore = g.momentum ?? 0;
    const wallEv = g.breachSecretWall(g.secretWall.x, g.secretWall.z, hero);
    expect(wallEv).toBeTruthy();
    expect(wallEv.gold).toBe(35);
    expect(g.vaultGoldBonus).toBe(35);
    expect(g.momentum).toBe(Math.min(100, mBefore + 25));
    expect(g.breachSecretWall(g.secretWall.x, g.secretWall.z, hero)).toBeNull();
  });
});
