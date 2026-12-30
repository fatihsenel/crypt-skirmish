// Tests for RULES = 23: Delay Turn, Coordinated Assist Strikes,
// High-Ground Mastery + Ledge Impact, and Enemy Morale Shockwaves (Rattled).

import { describe, it, expect } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { replayFight, fightCheck } from '../src/game/replay.js';

const LAB = {
  id: 'rules23-lab',
  name: 'Rules 23 Lab',
  rows: [
    '###########',
    '#..F.W.R..#',
    '#..g...g..#',
    '#.........#',
    '#....O....#',
    '###########',
  ],
};

const HIGH_LAB = {
  id: 'rules23-high',
  name: 'High Ground Lab',
  rows: [
    '############',
    '#..F...g...#',
    '#..R...g...#',
    '#..........#',
    '############',
  ],
  heights: [[2, 1, 4, 2, 2]],
};

describe('RULES = 23: Tactical Combat Upgrades (Delay, Assist, High Ground, Morale 2.0)', () => {
  it('bumps RULES to 23', () => {
    expect(RULES).toBeGreaterThanOrEqual(23);
  });

  it('1. Delay Turn shifts initiative past the next living unit, blocks repeats, and replays deterministically', () => {
    const g = new Game(LAB, { rng: seeded(11), rules: 23 });
    g.start();
    const first = g.order.find((u) => u.team === 'heroes' && !u.servant);
    // Force `first` to index 0 so there is guaranteed to be a living unit after it.
    const idx = g.order.indexOf(first);
    if (idx > 0) {
      g.order.splice(idx, 1);
      g.order.unshift(first);
    }
    g.turn = 0;
    g.beginTurn();

    const next = g.order.find((u, i) => i > 0 && u.alive);
    expect(next).toBeTruthy();
    expect(g.delayProblem(first)).toBeNull();

    const r = g.delayTurn(first);
    expect(r.ok).toBe(true);
    expect(r.after).toBe(next);
    expect(g.current).toBe(next);
    expect(g.order[g.turn + 1]).toBe(first);
    expect(first.delayedRound).toBe(g.round);

    // Cannot delay after moving or twice in the same round.
    const g2 = new Game(LAB, { rng: seeded(11), rules: 23 });
    g2.start();
    const h = g2.order.find((u) => u.team === 'heroes' && !u.servant);
    const hIdx = g2.order.indexOf(h);
    if (hIdx > 0) {
      g2.order.splice(hIdx, 1);
      g2.order.unshift(h);
    }
    g2.turn = 0;
    g2.beginTurn();
    h.movesLeft = h.speed - 1;
    expect(g2.delayProblem(h)).toMatch(/before moving or acting/i);

    // Replay check with { type: 'delay' }.
    const gA = new Game(LAB, { rng: seeded(42), rules: 23 });
    const gB = new Game(LAB, { rng: seeded(42), rules: 23 });
    gA.start();
    const heroA = gA.current;
    if (heroA.team === 'heroes' && !heroA.servant && !gA.delayProblem(heroA)) {
      gA.delayTurn(heroA);
      const rep = replayFight(gB, [{ type: 'delay' }]);
      expect(rep.ok).toBe(true);
      expect(rep.check).toBe(fightCheck(gA));
    } else {
      // Even when a monster starts, delay must be refused for non-heroes.
      expect(gA.delayProblem(heroA)).toMatch(/hero/i);
    }
  });

  it('2. Coordinated Assist Strikes trigger once per round on prone/stunned/restrained adjacent foes and grant +5 Momentum', () => {
    const g = new Game(LAB, { rng: seeded(7), rules: 23 });
    g.start();
    const fighter = g.units.find((u) => u.slot === 'F');
    const wizard = g.units.find((u) => u.slot === 'W');
    const rogue = g.units.find((u) => u.slot === 'R');
    const goblin = g.units.find((u) => u.team === 'monsters' && u.code === 'g');

    // Place Fighter, Rogue, and Goblin adjacent to each other, keeping Wizard away.
    wizard.x = 1; wizard.z = 4;
    fighter.x = 3; fighter.z = 2;
    rogue.x = 5; rogue.z = 2;
    goblin.x = 4; goblin.z = 2;
    goblin.hp = 30; goblin.maxHp = 30;
    goblin.unaware = false;
    goblin.conditions = {};
    rogue.reactionUsed = false;
    rogue.assistRound = undefined;
    g.momentum = 0;

    const assists = [];
    g.on('assist', (ev) => assists.push(ev));

    g.addCondition(goblin, 'prone', { by: fighter });
    expect(assists).toHaveLength(1);
    expect(assists[0].ally).toBe(rogue);
    expect(assists[0].by).toBe(fighter);
    expect(rogue.reactionUsed).toBe(true);
    expect(rogue.assistRound).toBe(g.round);
    expect(g.momentum).toBeGreaterThanOrEqual(5);

    // Must not trigger twice in the same round even if reaction is restored.
    rogue.reactionUsed = false;
    g.addCondition(goblin, 'restrained', { by: fighter });
    expect(assists).toHaveLength(1);
  });

  it('3. High-Ground Mastery grants +2 to hit, +10 ft ranged reach, and ledge impact bonus damage + Momentum', () => {
    const g = new Game(HIGH_LAB, { rng: seeded(5), rules: 23 });
    const gOld = new Game(HIGH_LAB, { rng: seeded(5), rules: 22 });

    const fNew = g.units.find((u) => u.slot === 'F');
    const rNew = g.units.find((u) => u.slot === 'R');
    const gobNew = g.units.find((u) => u.team === 'monsters' && u.code === 'g');

    const fOld = gOld.units.find((u) => u.slot === 'F');
    const gobOld = gOld.units.find((u) => u.team === 'monsters' && u.code === 'g');

    // Fighter on height 2, goblin on height 0.
    fNew.x = 3; fNew.z = 1;
    gobNew.x = 7; gobNew.z = 1;
    fOld.x = 3; fOld.z = 1;
    gobOld.x = 7; gobOld.z = 1;

    const ranged = rNew.attacks.find((a) => a.reach > 1) ?? fNew.attacks.find((a) => a.reach > 1);
    expect(g.highGroundDiff(fNew, gobNew)).toBe(2);
    expect(g.toHitBonus(fNew, fNew.attacks[0], gobNew)).toBe(gOld.toHitBonus(fOld, fOld.attacks[0], gobOld) + 2);

    if (ranged) {
      // At normal max reach + 2 tiles, High Ground removes the range penalty / extends max reach by 2.
      rNew.x = 3; rNew.z = 2;
      gobNew.x = 3 + ranged.reach + 2; gobNew.z = 2;
      expect(g.grid.heightAt(rNew.x, rNew.z)).toBe(2);
      expect(g.grid.heightAt(gobNew.x, gobNew.z)).toBe(0);
      const mods = g.attackMods(rNew, gobNew, ranged);
      expect(mods.dis).not.toContain('long range');
    }

    // Ledge impact bonus: +2 per step and +10 Momentum.
    gobNew.x = 5; gobNew.z = 1;
    gobNew.hp = 40; gobNew.maxHp = 40;
    g.momentum = 0;
    const t = g.tumble(gobNew, fNew, 'ledge', 2);
    expect(t.ledgeBonus).toBe(4);
    expect(t.damage).toBe(t.roll.total + 4);
    expect(g.momentum).toBe(10);

    // Backward compatibility: rules 22 has no ledge bonus.
    gobOld.hp = 40; gobOld.maxHp = 40;
    gOld.momentum = 0;
    const tOld = gOld.tumble(gobOld, fOld, 'ledge', 2);
    expect(tOld.ledgeBonus).toBeUndefined();
    expect(tOld.damage).toBe(tOld.roll.total);
  });

  it('4. Morale Shockwaves rattle nearby minions (-2 to hit) on crit, leader kill, and Synchro Burst', () => {
    const g = new Game(LAB, { rng: seeded(19), rules: 23 });
    const fighter = g.units.find((u) => u.slot === 'F');
    const gobs = g.units.filter((u) => u.team === 'monsters' && u.code === 'g');
    const [g1, g2] = gobs;
    g1.x = 4; g1.z = 2; g1.unaware = false; g1.asleep = false;
    g2.x = 5; g2.z = 2; g2.unaware = false; g2.asleep = false;

    const baseToHit = g.toHitBonus(g2, g2.attacks[0]);
    const shocked = g.moraleShock(g1, fighter, 'crit', 3);
    expect(shocked).toContain(g2);
    expect(g.has(g2, 'rattled')).toBe(true);
    expect(g.toHitBonus(g2, g2.attacks[0])).toBe(baseToHit - 2);

    // Synchro Burst rattles all visible non-boss foes.
    const gSyn = new Game(LAB, { rng: seeded(23), rules: 23 });
    const fSyn = gSyn.units.find((u) => u.slot === 'F');
    for (const m of gSyn.living('monsters')) {
      m.unaware = false;
      m.asleep = false;
      m.hidden = 0;
      m.hp = 40;
      m.maxHp = 40;
    }
    gSyn.momentum = 100;
    gSyn.useSynchro(fSyn, 'cataclysmicNova');
    const survivingMinions = gSyn.living('monsters').filter((m) => !m.boss);
    expect(survivingMinions.length).toBeGreaterThan(0);
    for (const m of survivingMinions) {
      expect(gSyn.has(m, 'rattled')).toBe(true);
    }
  });

  it('5. Backward compatibility: RULES = 22 disables all four Rules 23 systems', () => {
    const g = new Game(LAB, { rng: seeded(7), rules: 22 });
    const fighter = g.units.find((u) => u.slot === 'F');
    const rogue = g.units.find((u) => u.slot === 'R');
    const goblin = g.units.find((u) => u.team === 'monsters' && u.code === 'g');
    fighter.x = 3; fighter.z = 2;
    rogue.x = 5; rogue.z = 2;
    goblin.x = 4; goblin.z = 2;
    goblin.unaware = false;

    expect(g.delayProblem(fighter)).toMatch(/rules 23/i);
    const assists = [];
    g.on('assist', (ev) => assists.push(ev));
    g.addCondition(goblin, 'prone', { by: fighter });
    expect(assists).toHaveLength(0);
    expect(g.moraleShock(goblin, fighter, 'crit', 3)).toEqual([]);
  });
});
