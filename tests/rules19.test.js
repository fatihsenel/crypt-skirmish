// Tests for RULES = 19: Party Momentum & 2-Hero Synchro Bursts, Telegraphed Boss Hazard Zones,
// Destructible Stone Columns, Slayer Bounties & Mastery, Tactical Breakdown, and Guild Expeditions.

import { describe, it, expect } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { key } from '../src/game/grid.js';
import { SYNCHRO_LIST } from '../src/game/synchro.js';
import { dailyBountiesFor, masteryRank } from '../src/game/bounties.js';
import { analyzeFight } from '../src/game/tacticalReview.js';
import { EXPEDITIONS, expeditionOdds } from '../src/game/expeditions.js';

const SIEGE_ARENA = {
  id: 'siege-test',
  name: 'Siege Lab',
  rows: [
    '#########',
    '#..F.W..#',
    '#...|...#',
    '#..g.g..#',
    '#########',
  ],
};

describe('RULES = 19: Synchro Bursts, Boss Hazards, Shatter, Bounties, Review & Expeditions', () => {
  it('bumps RULES to at least 19 and exposes 4 Synchro Bursts', () => {
    expect(RULES).toBeGreaterThanOrEqual(19);
    expect(SYNCHRO_LIST).toHaveLength(4);
  });

  it('charges Party Momentum on monster kill and unleashes a Synchro Burst at 100%', () => {
    const g = new Game(SIEGE_ARENA, { rng: seeded(3), rules: 19, senses: false });
    const hero = g.units.find((u) => u.slot === 'F');
    const foe = g.units.find((u) => u.team === 'monsters');
    expect(g.momentum).toBe(0);
    g.applyDamage(foe, 999, hero);
    expect(g.momentum).toBe(20);
    g.addMomentum(80, 'test');
    expect(g.momentum).toBe(100);
    hero.hp = Math.max(1, hero.maxHp - 10);
    const res = g.useSynchro(hero, 'aegisPhalanx');
    expect(res.ok).toBe(true);
    expect(g.momentum).toBe(0);
    expect(hero.tempHp).toBeGreaterThanOrEqual(10);
  });

  it('shatters stone columns into rubble AoE and telegraphs + detonates Boss Hazard Zones', () => {
    const g = new Game(SIEGE_ARENA, { rng: seeded(9), rules: 19, senses: false });
    const hero = g.units.find((u) => u.slot === 'F');
    const foe = g.units.find((u) => u.team === 'monsters');
    foe.boss = true;
    foe.hp = 80; foe.maxHp = 80;
    foe.x = 4; foe.z = 3; // adjacent to column at (4, 2)
    expect(g.grid.props.get(key(4, 2))?.kind).toBe('column');
    const hpBefore = foe.hp;
    const sh = g.shatterColumn(4, 2, hero);
    expect(sh).toBeTruthy();
    expect(g.grid.props.has(key(4, 2))).toBe(false);
    expect(foe.hp).toBeLessThan(hpBefore);

    // Boss hazard telegraph -> detonate on next tick
    g.bossHazardsTick();
    expect(g.hazards.length).toBe(1);
    const heroHp = hero.hp;
    g.bossHazardsTick();
    expect(hero.hp).toBeLessThan(heroHp);
  });

  it('generates 3 daily Slayer Bounties and ranks Bestiary Mastery tiers', () => {
    const b = dailyBountiesFor('2026-12-29');
    expect(b).toHaveLength(3);
    expect(masteryRank(0).tier).toBe('Novice');
    expect(masteryRank(3).tier).toBe('Bronze');
    expect(masteryRank(10).tier).toBe('Silver');
    expect(masteryRank(25).tier).toBe('Gold');
  });

  it('analyzes post-fight turning point and computes Guild Expedition class-synergy odds', () => {
    const g = new Game(SIEGE_ARENA, { rng: seeded(5), rules: 19, senses: false });
    const hero = g.units.find((u) => u.slot === 'F');
    g.blows.push({ round: 2, to: hero.id, by: 'goblin', dmg: 18, down: true });
    const rec = { log: [{ type: 'end' }, { type: 'end' }, { type: 'move', x: 3, z: 2 }] };
    const rev = analyzeFight(g, rec, { combos: [] });
    expect(rev.turningRound).toBe(2);
    expect(rev.downed).toBe(1);
    expect(rev.tips.length).toBeGreaterThan(0);

    const exp = EXPEDITIONS[0];
    expect(expeditionOdds(exp, ['W', 'S'])).toBeGreaterThan(expeditionOdds(exp, ['F', 'P']));
  });
});
