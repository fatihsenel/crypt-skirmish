import { describe, it, expect } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { levelById } from '../src/game/maps.js';
import { newCampaign, parseSave, serialize } from '../src/game/campaign.js';
import { completeFight } from '../src/game/settle.js';
import { canSplitPotions, splitPotions } from '../src/game/potions.js';
import { bondKey, cleanBonds, mergeBonds, isBonded, bondedPartners, BOND_THRESHOLD } from '../src/game/bonds.js';
import { RoomCore } from '../worker/src/room.js';

describe('Hero Bonds & Duo Synergies (rules 14)', () => {
  it('normalizes bond keys, merges fight gains, and reports newly forged bonds', () => {
    expect(bondKey('W', 'F')).toBe('F-W');
    expect(bondKey('F', 'F')).toBeNull();
    expect(cleanBonds({ 'W-F': 4, 'X-Y': 2, 'F-C': -1 })).toEqual({ 'F-W': 4 });
    const { bonds, forged } = mergeBonds({ 'F-W': 1 }, { 'W-F': 2, 'R-C': 3 });
    expect(bonds).toEqual({ 'F-W': 3, 'C-R': 3 });
    expect(forged).toEqual([['F', 'W'], ['C', 'R']]);
    expect(isBonded(bonds, 'F', 'W')).toBe(true);
    expect(bondedPartners(bonds, 'F')).toEqual(['W']);
  });

  it('grants Shield of Comrades (+1 AC adjacent) and Tandem Strike (+1 hit, +2 dmg) under rules 14', () => {
    const camp = newCampaign('normal');
    const bonded = new Game(levelById('crypt'), { party: camp.party, rng: seeded(5), bonds: { 'F-R': BOND_THRESHOLD }, rules: RULES });
    const f = bonded.units.find((u) => u.slot === 'F');
    const r = bonded.units.find((u) => u.slot === 'R');
    const foe = bonded.units.find((u) => u.team === 'monsters');
    // Place F and R apart first, then adjacent
    f.x = 2; f.z = 2; r.x = 5; r.z = 5;
    const baseAc = bonded.acOf(f);
    r.x = 3; r.z = 2;
    expect(bonded.acOf(f)).toBe(baseAc + 1);

    // Tandem Strike: R hurts foe, then F gets tandem bonus
    expect(bonded.tandemBond(f, foe)).toBe(false);
    bonded.applyDamage(foe, 3, r);
    expect(bonded.tandemBond(f, foe)).toBe(true);

    // Healing earns bond progress and persists through completeFight + save/load
    f.hp = Math.max(1, f.hp - 5);
    const c = bonded.units.find((u) => u.slot === 'C');
    bonded.heal(f, 4, c);
    expect(bonded.bondGains['C-F']).toBe(2);
    bonded.heal(f, 1, c);
    const { state, report } = completeFight(camp, 'crypt', bonded);
    expect(report.forged).toEqual([['C', 'F']]);
    expect(state.bonds['C-F']).toBeGreaterThanOrEqual(BOND_THRESHOLD);
    const reloaded = parseSave(serialize(state));
    expect(reloaded.bonds).toEqual(state.bonds);
  });
});

describe('Multi-Phase Bosses (rules 14)', () => {
  it('triggers Morvath darkness phase at half HP under rules 14, and not under rules 13', () => {
    const camp = newCampaign('normal');
    const g14 = new Game(levelById('sanctum'), { party: camp.party, rng: seeded(3), rules: RULES });
    const morvath = g14.units.find((u) => u.name === 'Morvath');
    const events = [];
    g14.on('bossPhase', (e) => events.push(e));
    g14.applyDamage(morvath, Math.ceil(morvath.maxHp / 2), g14.units.find((u) => u.slot === 'F'));
    expect(morvath.phased).toBe(true);
    expect(events).toHaveLength(1);
    expect(events[0].kind).toBe('darkness');
    expect(morvath.tempHp).toBe(12);
    expect(g14.dark.size).toBeGreaterThan(0);

    // Rules 13 leaves bosses unchanged
    const g13 = new Game(levelById('sanctum'), { party: camp.party, rng: seeded(3), rules: 13 });
    const m13 = g13.units.find((u) => u.name === 'Morvath');
    g13.applyDamage(m13, Math.ceil(m13.maxHp / 2), g13.units.find((u) => u.slot === 'F'));
    expect(m13.phased).toBeUndefined();
  });

  it('triggers Varek rally, Tharok tremor, and Skarnvald blizzard phases at half HP', () => {
    const camp = newCampaign('normal');
    for (const [room, name, kind] of [['barrow', 'Varek', 'rally'], ['labyrinth', 'Tharok', 'tremor'], ['hoard', 'Skarnvald', 'blizzard']]) {
      const g = new Game(levelById(room), { party: camp.party, rng: seeded(7), rules: RULES });
      const boss = g.units.find((u) => u.name === name);
      const phases = [];
      g.on('bossPhase', (e) => phases.push(e));
      g.applyDamage(boss, Math.ceil(boss.maxHp / 2), g.units.find((u) => u.slot === 'F'));
      expect(phases, `${name} phase`).toHaveLength(1);
      expect(phases[0].kind).toBe(kind);
    }
  });
});

describe('Co-op tactical pings & live spectating', () => {
  it('supports spectators without taking player seats and broadcasts tactical beacons', () => {
    const room = new RoomCore();
    const p1 = room.hello('aaaaaaaa11', 'Alice', 1000);
    expect(p1.error).toBeUndefined();
    const spec = room.hello('bbbbbbbb22', 'Watcher', 1001, { watch: true });
    expect(spec.error).toBeUndefined();
    expect(spec.out[0].msg.watch).toBe(true);
    expect(room.players).toHaveLength(1);
    expect(room.view().spectators).toBe(1);

    // Start a fight so beacons work
    room.message('aaaaaaaa11', { t: 'start', fight: { node: 'crypt', seed: 1 } }, 1002);

    // Spectator cannot send commands or beacons
    expect(room.message('bbbbbbbb22', { t: 'cmd', g: room.game, at: 0, cmd: { type: 'end' } }, 1003).out).toEqual([]);
    expect(room.message('bbbbbbbb22', { t: 'beacon', x: 3, z: 4, kind: 'focus' }, 1004).out).toEqual([]);
    expect(room.message('bbbbbbbb22', { t: 'ping' }, 1005).out).toEqual([{ to: 'bbbbbbbb22', msg: { t: 'pong' } }]);

    // Seated player broadcasts a tactical beacon
    const b = room.message('aaaaaaaa11', { t: 'beacon', x: 5, z: 6, kind: 'focus' }, 1006);
    expect(b.out).toEqual([{ to: '*', msg: { t: 'beacon', x: 5, z: 6, kind: 'focus', by: 'aaaaaaaa11', name: 'Alice' } }]);
    // Invalid beacon rejected
    expect(room.message('aaaaaaaa11', { t: 'beacon', x: -1, z: 6, kind: 'focus' }, 1007).out).toEqual([]);
    expect(room.message('aaaaaaaa11', { t: 'beacon', x: 5, z: 6, kind: 'bogus' }, 1008).out).toEqual([]);

    // Spectator leaving decrements spectator count
    room.leave('bbbbbbbb22', 1009);
    expect(room.view().spectators).toBe(0);
  });

  it('splits uneven potions evenly across living heroes', () => {
    const camp = newCampaign('normal');
    camp.party.F.potions = 5;
    camp.party.W.potions = 0;
    camp.party.R.potions = 1;
    camp.party.C.potions = 0;
    expect(canSplitPotions(camp)).toBe(true);
    const after = splitPotions(camp);
    expect(canSplitPotions(after)).toBe(false);
    expect([after.party.F.potions, after.party.W.potions, after.party.R.potions, after.party.C.potions]).toEqual([2, 2, 1, 1]);
  });
});
