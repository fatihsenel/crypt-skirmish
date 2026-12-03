import { describe, it, expect } from 'vitest';
import { Game } from '../src/game/combat.js';
import { levelById } from '../src/game/maps.js';
import { NODES, newCampaign, takeRest, equip, equipProblem, parseSave, serialize, HERO_CODES } from '../src/game/campaign.js';
import { completeFight } from '../src/game/settle.js';
import { roomGoal, goalMet, PRESS_AFTER } from '../src/game/roomGoals.js';
import { scoutRoom, scoutFor, scoutProblem, roomMonsters } from '../src/game/scouting.js';
import { key } from '../src/game/grid.js';

const won = (state, node, rules) => {
  const g = new Game(levelById(NODES[node].level), { party: state.party, ...(rules && { rules }) });
  for (const m of g.units) if (m.team === 'monsters') m.alive = false;
  return completeFight(state, node, g);
};
const toRound = (g, n) => { while (g.round < n && !g.over) g.endTurn(); };

describe('room bounties', () => {
  it('ask about a room’s gong or prisoner, else one of the plain kinds, and none for rests', () => {
    expect(roomGoal('warren').kind).toBe('silent');
    expect(roomGoal('larder').kind).toBe('rescue');
    expect(['swift', 'unbroken', 'thorough']).toContain(roomGoal('crypt').kind);
    expect(roomGoal('chapel')).toBeNull();
    expect(roomGoal('pilgrim')).toBeNull();
    expect(roomGoal('deep:3:1')).toBeNull();
    expect(roomGoal('sanctum').n).toBe(7);
    expect(roomGoal('crypt')).toEqual(roomGoal('crypt')); // the same every time
  });

  it('pay their gold with the room’s when met', () => {
    const s = newCampaign();
    const goal = roomGoal('crypt');
    const g = new Game(levelById('crypt'), { party: s.party });
    for (const m of g.units) if (m.team === 'monsters') m.alive = false;
    for (const c of g.grid.chests.values()) c.opened = true;
    g.round = 2;
    expect(goalMet('crypt', g)).toBe(true);
    const { state, report } = completeFight(s, 'crypt', g);
    expect(report.bounty.met).toBe(true);
    expect(state.gold).toBe(20 + goal.gold);
    g.round = 9;
    if (goal.kind === 'swift') expect(goalMet('crypt', g)).toBe(false);
  });
});

describe('scouting', () => {
  const s = { ...newCampaign(), cleared: ['crypt'], at: 'crypt' };

  it('sends the stealthiest hero and settles the same way every time', () => {
    const a = scoutRoom(s, 'warren');
    expect(a.scout.code).toBe('R'); // the Rogue: Stealth expertise
    expect(scoutRoom(s, 'warren').scout).toEqual(a.scout);
    expect(['ambush', 'alert']).toContain(scoutFor(a, 'warren'));
    expect(a.scout.result === 'ambush').toBe(a.scout.d20 + a.scout.bonus >= a.scout.dc);
    expect(scoutProblem(a, 'warren')).toBe('Already scouted');
    expect(scoutProblem(s, 'chapel')).toBe('Nothing to scout');
    expect(scoutFor(a, 'ossuary')).toBeNull();
    expect(parseSave(serialize(a)).scout).toEqual(a.scout);
  });

  it('is forgotten once the room is won', () => {
    const a = scoutRoom(s, 'warren');
    expect(won(a, 'warren').state.scout).toBeUndefined();
  });

  it('counts what waits in the room', () => {
    const seen = roomMonsters('warren');
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((m) => m.count > 0 && m.name)).toBe(true);
  });

  it('an ambush puts every hero first; a spotted scout wakes the room (rules 15 only)', () => {
    const party = newCampaign().party;
    const amb = new Game(levelById('warren'), { party, scout: 'ambush', rng: () => 0.99 });
    amb.start();
    const firstFoe = amb.order.findIndex((u) => u.team === 'monsters');
    expect(amb.order.slice(firstFoe).every((u) => u.team === 'monsters')).toBe(true);
    const alert = new Game(levelById('warren'), { party, scout: 'alert' });
    expect(alert.units.filter((u) => u.team === 'monsters').some((u) => u.unaware)).toBe(false);
    const old = new Game(levelById('warren'), { party, scout: 'alert', rules: 14 });
    expect(old.scout).toBeNull();
    expect(old.units.some((u) => u.unaware)).toBe(true);
  });
});

describe('exhaustion from pressing on', () => {
  it('comes after the third fight in a row without a long rest and a rest clears it', () => {
    let s = newCampaign();
    for (const node of ['crypt', 'warren']) s = won(s, node).state;
    expect(HERO_CODES.every((c) => !s.party[c].exhaustion)).toBe(true);
    const r = won(s, 'ossuary');
    expect(PRESS_AFTER).toBe(3);
    expect(r.report.exhausted).toBe(1);
    expect(HERO_CODES.every((c) => r.state.party[c].exhaustion === 1)).toBe(true);
    expect(parseSave(serialize(r.state)).party.F.exhaustion).toBe(1);
    const rested = takeRest(r.state, 'chapel');
    expect(rested.party.F.exhaustion).toBeUndefined();
    expect(rested.pressed).toBeUndefined();
  });

  it('pays more gold for a room fought through it', () => {
    const s = newCampaign();
    for (const c of HERO_CODES) s.party[c].exhaustion = 2;
    const g = new Game(levelById('crypt'), { party: s.party });
    for (const m of g.units) if (m.team === 'monsters') m.alive = false;
    g.round = 99; // no swift bounty
    const { report } = completeFight(s, 'crypt', g);
    expect(report.pressGold).toBe(10); // 25% a level of 20 gold
  });

  it('halves speed at 2 and puts attacks and saves at disadvantage at 3 (rules 15 only)', () => {
    const party = newCampaign().party;
    const fresh = new Game(levelById('crypt'), { party }).units.find((u) => u.slot === 'F');
    party.F = { ...party.F, exhaustion: 3 };
    const g = new Game(levelById('crypt'), { party });
    const f = g.units.find((u) => u.slot === 'F');
    expect(f.speed).toBe(Math.floor(fresh.speed / 2));
    const foe = g.units.find((u) => u.team === 'monsters');
    expect(g.attackMods(f, foe, f.attacks[0]).dis).toContain('exhausted');
    expect(g.checkMode(f)).toBe('dis');
    const old = new Game(levelById('crypt'), { party, rules: 14 }).units.find((u) => u.slot === 'F');
    expect(old.speed).toBe(fresh.speed);
    expect(old.exhaustion).toBeUndefined();
  });
});

describe('rooms that change as the rounds go by (rules 15)', () => {
  it('the Black Armory’s oil catches on round 3 and burns on', () => {
    const g = new Game(levelById('armory'), { senses: false });
    const seen = [];
    g.on('blaze', (r) => seen.push(r));
    g.start();
    toRound(g, 3);
    expect(seen).toHaveLength(1);
    expect(g.burningTiles().has(key(13, 6))).toBe(true);
    toRound(g, 9);
    expect(g.burningTiles().has(key(13, 6))).toBe(true);
    const old = new Game(levelById('armory'), { senses: false, rules: 14 });
    old.start();
    toRound(old, 4);
    expect(old.burningTiles().size).toBe(0);
  });

  it('the Spider Nest’s ceilings creak, then come down by themselves', () => {
    const g = new Game(levelById('nest'), { senses: false });
    const creaks = [];
    const falls = [];
    g.on('creak', (r) => creaks.push(g.round));
    g.on('collapse', (r) => falls.push(...r.caveIns.map((c) => `${c.x},${c.z}@${g.round}`)));
    g.start();
    toRound(g, 7);
    if (g.over) return;
    expect(creaks).toEqual([4, 6]);
    expect(falls).toEqual(['10,7@5', '10,2@7']);
    expect(g.rubble.has(key(10, 7))).toBe(true);
  });
});

describe('attunement', () => {
  it('stops a fourth magic item that needs it, but not a runed weapon', () => {
    const s = newCampaign();
    s.party.F.items = ['ringProtection', 'cloakProtection', 'amuletHealth'];
    s.pack = ['gauntletsOgre', 'weaponPlus1'];
    expect(equipProblem(s, 0, 'F')).toBe('Attuned to 3 items already');
    expect(equipProblem(s, 1, 'F')).toBeNull();
    expect(equip(s, 0, 'F')).toBe(s);
  });
});
