// Tests for RULES = 24: Bonus-Action Weapon Coatings (Frost, Venom, Spark Oils),
// Breakable Enemy Formations (Shield Wall & Ritual Tether), and Overkill Cleave.

import { describe, it, expect } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { key } from '../src/game/grid.js';
import { replayFight } from '../src/game/replay.js';

const LAB = {
  id: 'rules24-lab',
  name: 'Rules 24 Lab',
  rows: [
    '###########',
    '#..F.W.R..#',
    '#..g...g..#',
    '#..~.~.~..#',
    '#....f....#',
    '###########',
  ],
};

describe('RULES = 24: Weapon Coatings, Enemy Formations & Overkill Cleave', () => {
  it('bumps RULES to 24', () => {
    expect(RULES).toBeGreaterThanOrEqual(24);
  });

  it('1. Weapon Coatings spend bonus action + charge, add 1d4 elemental dmg, trigger water/chill/poison, last 3 turns & replay', () => {
    const g = new Game(LAB, { rng: seeded(13), rules: 24 });
    g.start();
    const fighter = g.units.find((u) => u.slot === 'F');
    const goblin = g.units.find((u) => u.team === 'monsters' && u.code === 'g');

    // Bring fighter to front of order cleanly.
    const idx = g.order.indexOf(fighter);
    if (idx > 0) {
      g.order.splice(idx, 1);
      g.order.unshift(fighter);
    }
    g.turn = 0;
    g.beginTurn();

    expect(fighter.coatings).toBe(2);
    expect(g.coatProblem(fighter, 'frost')).toBeNull();
    const coated = g.coatWeapon(fighter, 'frost');
    expect(coated.ok).toBe(true);
    expect(fighter.bonusUsed).toBe(true);
    expect(fighter.coatings).toBe(1);
    expect(fighter.coating).toEqual({ id: 'frost', turns: 3 });

    // Place goblin on water tile adjacent to fighter and test Frost Oil hit + freeze + chill.
    fighter.x = 3; fighter.z = 2;
    goblin.x = 3; goblin.z = 3;
    goblin.hp = 40; goblin.maxHp = 40;
    goblin.ac = 5;
    goblin.unaware = false;
    const procs = [];
    g.on('coatingProc', (ev) => procs.push(ev));
    const melee = fighter.attacks.find((a) => a.reach === 1);
    let hitRes = null;
    for (let i = 0; i < 6 && !hitRes?.hit; i++) {
      fighter.actionUsed = false;
      fighter.attacksLeft = 0;
      hitRes = g.attack(fighter, goblin, melee);
    }
    expect(hitRes?.hit).toBe(true);
    expect(hitRes.coating?.id).toBe('frost');
    expect(hitRes.coating.roll.total).toBeGreaterThanOrEqual(1);
    expect(procs.length).toBeGreaterThanOrEqual(1);
    expect(g.frozen.has(key(goblin.x, goblin.z))).toBe(true);
    expect(goblin.chilled).toBe(1);

    // Next turn of chilled goblin loses 2 tiles (10 ft) of movement.
    const gIdx = g.order.indexOf(goblin);
    g.turn = gIdx;
    g.beginTurn();
    expect(goblin.movesLeft).toBe(Math.max(1, goblin.speed - 2));
    expect(goblin.chilled).toBe(0);

    // Spark Oil electrifies connected water.
    const gSpark = new Game(LAB, { rng: seeded(9), rules: 24 });
    gSpark.start();
    const fS = gSpark.units.find((u) => u.slot === 'F');
    const gobsS = gSpark.units.filter((u) => u.team === 'monsters' && u.code === 'g');
    const [g1, g2] = gobsS;
    fS.x = 3; fS.z = 2;
    g1.x = 3; g1.z = 3; g1.ac = 5; g1.hp = 40; g1.maxHp = 40; g1.unaware = false;
    g2.x = 5; g2.z = 3; g2.ac = 5; g2.hp = 40; g2.maxHp = 40; g2.unaware = false;
    gSpark.turn = gSpark.order.indexOf(fS);
    gSpark.beginTurn();
    gSpark.coatWeapon(fS, 'spark');
    const elEvents = [];
    gSpark.on('elemental', (ev) => elEvents.push(ev));
    for (let i = 0; i < 6; i++) {
      fS.actionUsed = false;
      const r = gSpark.attack(fS, g1, fS.attacks.find((a) => a.reach === 1));
      if (r.hit) break;
    }
    expect(elEvents.some((e) => e.kind === 'electrify')).toBe(true);

    // Venom Oil applies Poisoned on failed save.
    const gVen = new Game(LAB, { rng: () => 0.1, rules: 24 });
    gVen.start();
    const fV = gVen.units.find((u) => u.slot === 'F');
    const gV = gVen.units.find((u) => u.team === 'monsters' && u.code === 'g');
    fV.x = 3; fV.z = 2;
    gV.x = 4; gV.z = 2; gV.ac = 1; gV.hp = 40; gV.maxHp = 40; gV.unaware = false;
    fV.bonusUsed = false;
    gVen.turn = gVen.order.indexOf(fV);
    gVen.beginTurn();
    gVen.coatWeapon(fV, 'venom');
    fV.actionUsed = false;
    const vr = gVen.attack(fV, gV, fV.attacks.find((a) => a.reach === 1));
    if (vr.hit) {
      expect(vr.coating?.id).toBe('venom');
      expect(gVen.has(gV, 'poisoned')).toBe(true);
    }

    // Coating expires after 3 turns.
    const fTurn = g.order.indexOf(fighter);
    fighter.coating = { id: 'frost', turns: 1 };
    g.turn = fTurn;
    g.endTurn();
    expect(fighter.coating).toBeNull();

    // Replay check with { type: 'coat', id: 'venom' }.
    const gRep = new Game(LAB, { rng: seeded(42), rules: 24 });
    const gCheck = new Game(LAB, { rng: seeded(42), rules: 24 });
    gCheck.start();
    if (gCheck.current.team === 'heroes' && !gCheck.current.servant) {
      const r = replayFight(gRep, [{ type: 'coat', id: 'venom' }]);
      expect(r.ok).toBe(true);
    }
  });

  it('2. Breakable Enemy Formations: Shield Wall (+2 AC) & Ritual Tether (+1 AC, +2 dmg) grant +10 Momentum when broken', () => {
    const g = new Game(LAB, { rng: seeded(5), rules: 24 });
    g.start();
    const fighter = g.units.find((u) => u.slot === 'F');
    const [g1, g2] = g.units.filter((u) => u.team === 'monsters' && u.code === 'g');
    const fanatic = g.units.find((u) => u.code === 'f');

    // Make g1 and g2 aware and adjacent: Shield Wall (+2 AC).
    for (const m of [g1, g2, fanatic]) {
      m.unaware = false;
      m.asleep = false;
    }
    fanatic.x = 5; fanatic.z = 4;
    g1.x = 4; g1.z = 2; g1.maxHp = 20; g1.hp = 20;
    g2.x = 5; g2.z = 2; g2.maxHp = 10; g2.hp = 10;
    g.syncFormations();

    expect(g.shieldWalled(g1)).toBe(true);
    expect(g.shieldWalled(g2)).toBe(true);
    expect(g1.shieldWall).toBe(true);
    // g1 is highest maxHp ally in sight of fanatic -> Ritual Tether (+1 AC, +2 dmg).
    const tethers = g.ritualTethers();
    expect(tethers.length).toBe(1);
    expect(tethers[0].caster).toBe(fanatic);
    expect(tethers[0].target).toBe(g1);
    expect(g.acOf(g1)).toBe(g1.ac + 2 + 1); // +2 Shield Wall, +1 Ritual Tether
    expect(g.acOf(g2)).toBe(g2.ac + 2); // +2 Shield Wall

    const breaks = [];
    g.on('formationBreak', (ev) => breaks.push(ev));

    // Break Shield Wall by knocking g2 prone.
    g.momentum = 0;
    g.addCondition(g2, 'prone', { by: fighter });
    expect(g.shieldWalled(g1)).toBe(false);
    expect(g.acOf(g1)).toBe(g1.ac + 1); // only Ritual Tether remains

    // Break Ritual Tether by slaying the fanatic.
    g.momentum = 0;
    g.applyDamage(fanatic, 999, fighter);
    expect(g.ritualTethers()).toHaveLength(0);
    expect(g.acOf(g1)).toBe(g1.ac);
    expect(g.momentum).toBeGreaterThanOrEqual(10);
    expect(breaks.some((b) => b.kind === 'ritualTether')).toBe(true);
  });

  it('3. Overkill Cleave spills 1d6 to an adjacent foe, adds +10 Momentum & +10 ft stride on slayer’s turn', () => {
    const g = new Game(LAB, { rng: seeded(17), rules: 24 });
    g.start();
    const fighter = g.units.find((u) => u.slot === 'F');
    const [g1, g2] = g.units.filter((u) => u.team === 'monsters' && u.code === 'g');

    g.turn = g.order.indexOf(fighter);
    g.beginTurn();
    const baseMove = fighter.movesLeft;

    g1.x = 4; g1.z = 2; g1.hp = 4; g1.maxHp = 10; g1.unaware = false;
    g2.x = 5; g2.z = 2; g2.hp = 10; g2.maxHp = 20; g2.unaware = false;
    g.momentum = 0;

    const overkills = [];
    g.on('overkill', (ev) => overkills.push(ev));
    g.applyDamage(g1, 12, fighter); // 8 overkill >= 6

    expect(overkills).toHaveLength(1);
    expect(overkills[0].overkill).toBe(8);
    expect(overkills[0].spill).toBe(g2);
    expect(overkills[0].stride).toBe(2);
    expect(fighter.movesLeft).toBe(baseMove + 2);
    expect(g2.hp).toBeLessThan(10);
    expect(g.momentum).toBeGreaterThanOrEqual(30); // +20 kill + +10 overkill
  });

  it('4. Backward compatibility: RULES = 23 disables coatings, formations & overkill cleave', () => {
    const g = new Game(LAB, { rng: seeded(5), rules: 23 });
    g.start();
    const fighter = g.units.find((u) => u.slot === 'F');
    const [g1, g2] = g.units.filter((u) => u.team === 'monsters' && u.code === 'g');
    const fanatic = g.units.find((u) => u.code === 'f');

    expect(g.coatProblem(fighter, 'frost')).toMatch(/rules 24/i);
    for (const m of [g1, g2, fanatic]) { m.unaware = false; m.asleep = false; }
    g1.x = 4; g1.z = 2;
    g2.x = 5; g2.z = 2;
    expect(g.shieldWalled(g1)).toBe(false);
    expect(g.ritualTethers()).toEqual([]);

    const overkills = [];
    g.on('overkill', (ev) => overkills.push(ev));
    g1.hp = 2;
    g.applyDamage(g1, 20, fighter);
    expect(overkills).toHaveLength(0);
  });
});
