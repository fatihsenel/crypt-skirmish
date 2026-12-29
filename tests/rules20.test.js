// Tests for RULES = 20: Battle Analytics & HP-Swing Charts + Chaos Wheel & Seeded Race Mode.

import { describe, it, expect } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { buildBattleAnalytics } from '../src/game/analytics.js';
import { CHAOS_LIST, encodeRaceCode, decodeRaceCode } from '../src/game/chaosRace.js';

const LAB = {
  id: 'chaos-lab',
  name: 'Chaos Lab',
  rows: [
    '#########',
    '#..F.W..#',
    '#.......#',
    '#..g.g..#',
    '#########',
  ],
};

describe('RULES = 20: Battle Analytics, Chaos Wheel & Seeded Race Mode', () => {
  it('bumps RULES to at least 20 and round-trips Seeded Race Codes', () => {
    expect(RULES).toBeGreaterThanOrEqual(20);
    const code = encodeRaceCode({ mode: 'gauntlet', seed: 123456, chaos: true });
    expect(code).toMatch(/^RACE-GT-[0-9A-Z]+-C$/);
    const parsed = decodeRaceCode(code);
    expect(parsed).toEqual({ mode: 'gauntlet', seed: 123456, chaos: true });
    expect(decodeRaceCode('INVALID')).toBeNull();
  });

  it('triggers Chaos Wheel events deterministically under rules 20', () => {
    expect(CHAOS_LIST.length).toBe(5);
    const g = new Game(LAB, { rng: seeded(42), rules: 20, chaos: true, senses: false });
    let fired = null;
    g.on('chaos', (e) => { fired = e; });
    const ev = g.chaosTick();
    expect(ev.id).toBeTruthy();
    expect(fired?.event?.id).toBe(ev.id);
  });

  it('builds per-hero Battle Analytics and round-by-round damage swing series', () => {
    const g = new Game(LAB, { rng: seeded(7), rules: 20, senses: false });
    const hero = g.units.find((u) => u.slot === 'F');
    const foe = g.units.find((u) => u.team === 'monsters');
    g.round = 3;
    g.blows.push(
      { round: 1, by: hero.id, to: foe.id, dmg: 14, down: true },
      { round: 2, by: foe.id, to: hero.id, dmg: 9, down: false },
    );
    const snap = buildBattleAnalytics(g, { maxHit: 14, combos: ['electrify'] });
    expect(snap.totalDealt).toBe(14);
    expect(snap.totalTaken).toBe(9);
    expect(snap.series).toHaveLength(3);
    expect(snap.heroes[0].dealt).toBe(14);
    expect(snap.heroes[0].kills).toBe(1);
  });
});
