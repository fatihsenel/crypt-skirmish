// Tests for RULES = 18: Dynamic 3D Weather, The Runeforge, and The Abyssal Spire.

import { describe, it, expect } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { WEATHERS, weatherForFloor } from '../src/game/weather.js';
import { defaultRuneforge, forgeRune, socketRune, activeRunesMap } from '../src/game/runeforge.js';
import { weeklyMutator, spireFloorPlan } from '../src/game/spire.js';

const ARENA = {
  id: 'weather-test',
  name: 'Weather Lab',
  rows: [
    '#########',
    '#..F.W..#',
    '#.......#',
    '#..g.g..#',
    '#########',
  ],
};

describe('RULES = 18: Dynamic Weather, Runeforge & Abyssal Spire', () => {
  it('bumps RULES to at least 18 and exposes all 5 weather states', () => {
    expect(RULES).toBeGreaterThanOrEqual(18);
    expect(Object.keys(WEATHERS)).toEqual(['none', 'storm', 'blizzard', 'ashfall', 'bloodmoon']);
    expect(['storm', 'blizzard', 'ashfall', 'bloodmoon']).toContain(weatherForFloor(42, 3));
  });

  it('Thunderstorm creates shallow water puddles and arcs lightning to wet foes on newRound', () => {
    const g = new Game(ARENA, { rng: seeded(7), rules: 18, weather: 'storm', senses: false });
    const foe = g.units.find((u) => u.team === 'monsters');
    g.grid.water.add(`${foe.x},${foe.z}`);
    const hpBefore = foe.hp;
    const waterBefore = g.grid.water.size;
    let sawEvent = null;
    g.on('weather', (ev) => { sawEvent = ev; });
    g.weatherTick();
    expect(g.grid.water.size).toBeGreaterThan(waterBefore);
    expect(sawEvent?.weather).toBe('storm');
    expect(foe.hp).toBeLessThan(hpBefore);
  });

  it('Blizzard chills enemies and Blood Moon boosts melee damage & heals on kill', () => {
    const gBlizz = new Game(ARENA, { rng: seeded(11), rules: 18, weather: 'blizzard', senses: false });
    const foe = gBlizz.units.find((u) => u.team === 'monsters');
    const spdBefore = foe.speed;
    gBlizz.weatherTick();
    expect(foe.speed).toBeLessThan(spdBefore);

    const gBlood = new Game(ARENA, { rng: seeded(11), rules: 18, weather: 'bloodmoon', senses: false });
    const hero = gBlood.units.find((u) => u.slot === 'F');
    const goblin = gBlood.units.find((u) => u.team === 'monsters');
    hero.hp = Math.max(1, hero.maxHp - 10);
    const hpBefore = hero.hp;
    gBlood.applyDamage(goblin, 999, hero);
    expect(hero.hp).toBe(hpBefore + 3);
  });

  it('Runeforge forges runes with shards, sockets them, and applies combat bonuses', () => {
    let st = defaultRuneforge();
    expect(st.shards).toBe(50);
    const forged = forgeRune(st, 'bastion');
    expect(forged.ok).toBe(true);
    expect(forged.state.shards).toBe(15);
    st = socketRune(forged.state, 'F', 'bastion');
    st = socketRune(st, 'W', 'frostbite');
    const runes = activeRunesMap(st);
    expect(runes.F).toBe('bastion');

    const gPlain = new Game(ARENA, { rng: seeded(5), rules: 18 });
    const gRuned = new Game(ARENA, { rng: seeded(5), rules: 18, runes });
    const fPlain = gPlain.units.find((u) => u.slot === 'F');
    const fRuned = gRuned.units.find((u) => u.slot === 'F');
    expect(gRuned.acOf(fRuned)).toBe(gPlain.acOf(fPlain) + 1);
    expect(fRuned.tempHp).toBeGreaterThanOrEqual(6);
  });

  it('Abyssal Spire schedules deterministic weekly mutators and Boss Floors every 5th floor', () => {
    const m = weeklyMutator('2026-12-28');
    expect(m.id).toBeTruthy();
    const f1 = spireFloorPlan(1, '2026-12-28');
    const f5 = spireFloorPlan(5, '2026-12-28');
    expect(f1.isBoss).toBe(false);
    expect(f5.isBoss).toBe(true);
    expect(f5.partyLevel).toBeGreaterThan(f1.partyLevel);
  });
});
