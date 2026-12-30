import { describe, it, expect } from 'vitest';
import { Game } from '../src/game/combat.js';
import { PATHS, PATH_CLASSES, SRD_PATH, pathOf } from '../src/game/units.js';
import { newCampaign, choosePath, heroPath, heroUnit, parseSave, serialize } from '../src/game/campaign.js';
import { encodeFight, decodeFight } from '../src/game/fightLink.js';
import { applyCommand, monsterTurn, replayFight, fightCheck } from '../src/game/replay.js';
import { seeded } from '../src/game/dice.js';

/** A fight whose every die rolls `dice.r` (change it between steps). */
export function fight(room, opts = {}) {
  const dice = { r: 0.5 };
  const g = new Game(room, { senses: false, rng: () => dice.r, ...opts });
  g.start();
  return { g, dice, hero: (cls) => g.units.find((u) => u.cls === cls), foe: (code) => g.units.find((u) => u.code === code) };
}
const rec = (extra = {}) => ({ level: 3, items: [], hp: 99, alive: true, potions: 0, ...extra });
const ALL = ['F', 'P', 'Z', 'W', 'K', 'S', 'R', 'A', 'M', 'C', 'B', 'D'];
const SLOT = { F: 'F', P: 'F', Z: 'F', W: 'W', K: 'W', S: 'W', R: 'R', A: 'R', M: 'R', C: 'C', B: 'C', D: 'C' };

describe('second paths: data and records (rules 13)', () => {
  it('every class has one new path and an SRD path name', () => {
    for (const c of ALL) {
      const id = PATH_CLASSES[c];
      expect(PATHS[id].cls).toBe(c);
      expect(SRD_PATH[c]).toBeTruthy();
      expect(pathOf(c, id)).toBe(id);
      expect(pathOf(c, 'nonsense')).toBeNull();
    }
    expect(pathOf('F', 'gravecaller')).toBeNull();
  });

  it('a hero without a path builds as before', () => {
    for (const c of ALL) {
      for (const level of [3, 5, 8]) {
        const r = { cls: c, level, items: [] };
        const plain = { ...heroUnit(SLOT[c], r), id: 0 };
        expect({ ...heroUnit(SLOT[c], { ...r, path: undefined }), id: 0 }).toEqual(plain);
        expect(plain.path).toBeUndefined();
      }
    }
  });

  it('a path swaps the SRD path’s pieces for its own', () => {
    const champ = heroUnit('F', { level: 8, items: [] });
    expect(champ.critRange).toBe(19);
    const warden = heroUnit('F', { level: 8, items: [], path: 'warden' });
    expect(warden.critRange ?? 20).toBe(20);
    expect(warden.passives).not.toContain('improvedCritical');
    expect(warden.passives).toEqual(expect.arrayContaining(['holdLine', 'bulwark']));
    expect(heroUnit('F', { level: 6, items: [], path: 'warden' }).passives).not.toContain('bulwark');
    const s3 = heroUnit('W', { cls: 'S', level: 3, items: [], path: 'thunderborn' });
    expect(s3.spells).toContain('thunderwave');
    expect(s3.spells).not.toContain('burningHands');
    const s5 = heroUnit('W', { cls: 'S', level: 5, items: [], path: 'thunderborn' });
    expect(s5.spells).toContain('fireball'); // kept: the sim's balance check (Task 8)
    const monk = heroUnit('R', { cls: 'M', level: 6, items: [], path: 'ironBell' });
    expect(monk.passives).not.toContain('openHand');
    expect(monk.features).not.toContain('wholeness');
    expect(monk.passives).toEqual(expect.arrayContaining(['ringingBlow', 'stillMountain']));
    const bard = heroUnit('C', { cls: 'B', level: 6, items: [], path: 'dirges' });
    expect(bard.passives).not.toContain('cuttingWords');
    expect(bard.spells).not.toContain('massHealingWord');
    expect(bard.path).toBe('dirges');
  });

  it('a rules-12 fight ignores a path', () => {
    const room = { rows: ['#####', '#F.o#', '#####'] };
    expect(fight(room, { party: { F: rec({ level: 8, path: 'warden' }) } }).hero('Fighter').passives).toContain('holdLine');
    const old = fight(room, { party: { F: rec({ level: 8, path: 'warden' }) }, rules: 12 }).hero('Fighter');
    expect(old.passives).not.toContain('holdLine');
    expect(old.critRange).toBe(19);
  });

  it('is chosen at camp, kept in the save and a link, and cleared for another class', async () => {
    let s = newCampaign();
    expect(heroPath(s, 'F')).toBeNull();
    s = choosePath(s, 'F', 'warden');
    expect(heroPath(s, 'F')).toBe('warden');
    expect(choosePath(s, 'F', 'warden')).toBe(s);
    expect(choosePath(s, 'F', 'gravecaller')).toBe(s);
    expect(parseSave(serialize(s)).party.F.path).toBe('warden');
    const odd = JSON.parse(serialize(s));
    odd.party.F.cls = 'P';
    expect(parseSave(JSON.stringify(odd)).party.F.path).toBeUndefined();
    const record = { node: 'crypt', seed: 5, party: s.party, difficulty: 'normal', log: [{ type: 'end' }], result: 'defeat', check: 'x' };
    expect((await decodeFight(await encodeFight(record))).party.F.path).toBe('warden');
    const back = choosePath(s, 'F', null);
    expect(back.party.F.path).toBeUndefined();
    expect(heroPath(back, 'F')).toBeNull();
  });

  it('a change of path never leaves more saved slots than the new path allows', () => {
    let s = newCampaign();
    s.party.W.slots = { 1: 9, 2: 9 };
    s = choosePath(s, 'W', 'gravecaller');
    const max = heroUnit('W', { ...s.party.W, slots: undefined }).slotMax;
    for (const [k, v] of Object.entries(s.party.W.slots)) expect(v).toBeLessThanOrEqual(max[k]);
  });
});

/** Dice that come up in this order (as fractions of the die), then 0.5. */
const seq = (...vals) => () => (vals.length ? vals.shift() : 0.5);
/** It's `u`'s turn, fresh. */
function turnOf(g, u) {
  g.turn = g.order.indexOf(u);
  g.beginTurn();
}

describe('Warden, Iron Bell and Breaker', () => {
  it('Hold the Line: an opportunity attack that hits stops the foe where it stands', () => {
    const { g, hero, foe, dice } = fight({ rows: ['########', '#Fo....#', '########'] }, { party: { F: rec({ path: 'warden' }) } });
    const orc = foe('o');
    orc.hp = orc.maxHp = 200;
    turnOf(g, orc);
    dice.r = 0.9;
    const r = g.move(orc, 5, 1);
    const opp = r.steps.find((s) => s.type === 'opportunity');
    expect(opp.result.hit).toBe(true);
    expect(opp.held).toBe(true);
    expect([orc.x, orc.z]).toEqual([2, 1]);
    expect(orc.movesLeft).toBe(0);
    // An SRD Fighter's hit lets it walk on.
    const plain = fight({ rows: ['########', '#Fo....#', '########'] });
    const o2 = plain.foe('o');
    o2.hp = o2.maxHp = 200;
    turnOf(plain.g, o2);
    plain.dice.r = 0.9;
    plain.g.move(o2, 5, 1);
    expect(o2.x).toBe(5);
    expect(hero('Fighter').passives).toContain('holdLine');
  });

  it('Bulwark: allies next to a level-7 Warden have +1 AC', () => {
    const room = { rows: ['#######', '#FW.o.#', '#######'] };
    const w7 = fight(room, { party: { F: rec({ level: 7, path: 'warden' }) } });
    const p7 = fight(room, { party: { F: rec({ level: 7 }) } });
    expect(w7.g.acOf(w7.hero('Wizard'))).toBe(p7.g.acOf(p7.hero('Wizard')) + 1);
    const w6 = fight(room, { party: { F: rec({ level: 6, path: 'warden' }) } });
    expect(w6.g.acOf(w6.hero('Wizard'))).toBe(p7.g.acOf(p7.hero('Wizard')));
    const wiz = w7.hero('Wizard');
    wiz.x = 3;
    expect(w7.g.acOf(wiz)).toBe(p7.g.acOf(p7.hero('Wizard')));
  });

  it('Ringing Blow: a Flurry hit drives the foe back 10 ft unless it makes a STR save', () => {
    const { g, hero, foe } = fight({ rows: ['########', '#Ro....#', '########'] }, { party: { R: rec({ cls: 'M', path: 'ironBell' }) } });
    const m = hero('Monk');
    const orc = foe('o');
    orc.hp = orc.maxHp = 200;
    turnOf(g, m);
    g.attack(m, orc, m.attacks[0]);
    g.doAction(m, 'flurry');
    g.rng = seq(0.9, 0.5, 0); // a hit, damage, the orc's STR save a 1
    const r = g.attack(m, orc, m.attacks[0]);
    expect(r.topple).toBeNull();
    expect(r.ringing).toMatchObject({ stat: 'str', success: false });
    expect(r.ringing.push.map((p) => p.to.x)).toEqual([3, 4]);
    expect(orc.x).toBe(4);
    g.rng = seq(0.9, 0.5, 0.99); // the save made
    orc.x = 2;
    const r2 = g.attack(m, orc, m.attacks[0]);
    expect(r2.ringing).toMatchObject({ success: true, push: [] });
    expect(orc.x).toBe(2);
  });

  it('Still Mountain: no pushing, throwing or prone, and the first weapon hit each fight halved', () => {
    const { g, hero, foe, dice } = fight({ rows: ['#######', '#.Ro..#', '#######'] }, { party: { R: rec({ cls: 'M', level: 6, path: 'ironBell' }) } });
    const m = hero('Monk');
    const orc = foe('o');
    expect(g.pushTo(orc, m).why).toBeTruthy();
    expect(g.throwBack(orc, m, null).push).toBeNull();
    g.addCondition(m, 'prone');
    expect(g.has(m, 'prone')).toBe(false);
    turnOf(g, orc);
    dice.r = 0.9;
    const hp = m.hp;
    const r = g.attack(orc, m, orc.attacks[0]);
    expect(r.hit).toBe(true);
    expect(r.steady).toBe(true);
    expect(hp - m.hp).toBe(r.damage);
    turnOf(g, orc);
    expect(g.attack(orc, m, orc.attacks[0]).steady).toBeFalsy();
  });

  it('Shoulder Charge: while raging, a push takes the bonus action and leaves the attacks', () => {
    const { g, hero, foe } = fight({ rows: ['######', '#Fo_.#', '######'] }, { party: { F: rec({ cls: 'Z', path: 'breaker' }) } });
    const z = hero('Barbarian');
    const orc = foe('o');
    turnOf(g, z);
    g.doAction(z, 'rage');
    z.bonusUsed = false; // as if raging from an earlier turn
    const r = g.shove(z, orc, true);
    expect(r.ok).toBe(true);
    expect(r.shoulder).toBe(true);
    expect(z.bonusUsed).toBe(true);
    expect(z.actionUsed).toBe(false);
    expect(r.push.fall).toBe(true);
    expect(orc.fell).toBe(true);
  });

  it('a Berserker’s push still takes an attack', () => {
    const { g, hero, foe } = fight({ rows: ['######', '#Fo..#', '######'] }, { party: { F: rec({ cls: 'Z' }) } });
    const z = hero('Barbarian');
    turnOf(g, z);
    z.raging = true;
    const r = g.shove(z, foe('o'), true);
    expect(r.shoulder).toBeFalsy();
    expect(z.actionUsed).toBe(true);
  });

  it('Crush: a push into a wall hurts instead of failing, and crates break at a blow', () => {
    const { g, hero, foe } = fight({ rows: ['#####', '#Fo#.', '#=..#', '#####'] }, { party: { F: rec({ cls: 'Z', level: 6, path: 'breaker' }) } });
    const z = hero('Barbarian');
    const orc = foe('o');
    turnOf(g, z);
    expect(g.shoveProblem(z, orc, true)).toBeNull();
    const hp = orc.hp;
    const r = g.shove(z, orc, true);
    expect(r.crush.damage).toBeGreaterThan(0);
    expect(orc.hp).toBe(hp - r.crush.damage);
    expect([orc.x, orc.z]).toEqual([2, 1]);
    turnOf(g, z);
    const s = g.smash(z, 1, 2);
    expect(s.broken).toBe(true);
    const plain = fight({ rows: ['#####', '#Fo#.', '#####'] }, { party: { F: rec({ cls: 'Z', level: 6 }) } });
    turnOf(plain.g, plain.hero('Barbarian'));
    expect(plain.g.shoveProblem(plain.hero('Barbarian'), plain.foe('o'), true)).toMatch(/No room/);
  });
});

describe('Pact of the Deep, Thunderborn and Nightblade', () => {
  it('Grasp of the Deep: an Eldritch Blast hit pulls the foe 5 ft toward the warlock, once a turn', () => {
    const { g, hero, foe, dice } = fight({ rows: ['########', '#W...o.#', '########'] }, { party: { W: rec({ cls: 'K', path: 'deep' }) } });
    const k = hero('Warlock');
    const orc = foe('o');
    orc.hp = orc.maxHp = 200;
    turnOf(g, k);
    dice.r = 0.9;
    const blast = k.attacks.find((a) => a.name === 'Eldritch Blast');
    const r = g.attack(k, orc, blast);
    expect(r.pulled).toMatchObject({ from: { x: 5, z: 1 }, to: { x: 4, z: 1 } });
    expect(orc.x).toBe(4);
    k.actionUsed = false; // a second blast the same turn pulls no more
    expect(g.attack(k, orc, blast).pulled).toBeFalsy();
    expect(orc.x).toBe(4);
    orc.huge = true;
    turnOf(g, k);
    expect(g.attack(k, orc, blast).pulled).toBeFalsy();
  });

  it('Shadow Step: a blow that takes the warlock below half HP sends them to the farthest free tile within 30 ft, once a room', () => {
    const { g, hero, foe, dice } = fight({ rows: ['###########', '#oW.......#', '###########'] }, { party: { W: rec({ cls: 'K', level: 6, path: 'deep' }) } });
    const k = hero('Warlock');
    const orc = foe('o');
    turnOf(g, orc);
    k.hp = Math.ceil(k.maxHp / 2);
    dice.r = 0.9;
    const r = g.attack(orc, k, orc.attacks[0]);
    expect(k.alive).toBe(true);
    expect(r.shadowStep).toMatchObject({ from: { x: 2, z: 1 }, to: { x: 8, z: 1 } });
    expect([k.x, k.z]).toEqual([8, 1]);
    k.x = 2;
    k.hp = k.maxHp;
    turnOf(g, orc);
    k.hp = Math.ceil(k.maxHp / 2);
    expect(g.attack(orc, k, orc.attacks[0]).shadowStep).toBeFalsy();
  });

  it('Shadow Step off an opportunity attack mid-move ends the move where the step landed', () => {
    const { g, hero, foe, dice } = fight({ rows: ['##########', '#.oW.....#', '#........#', '##########'] }, { party: { W: rec({ cls: 'K', level: 6, path: 'deep' }) } });
    const k = hero('Warlock');
    foe('o');
    turnOf(g, k);
    k.hp = Math.ceil(k.maxHp / 2);
    dice.r = 0.9;
    const m = g.move(k, 6, 1);
    const st = m.steps.find((s) => s.type === 'opportunity');
    expect(st.result.shadowStep).toBeTruthy();
    expect([k.x, k.z]).toEqual([st.result.shadowStep.to.x, st.result.shadowStep.to.z]);
    expect(m.interrupted).toBe(true);
    expect(k.movesLeft).toBe(0);
  });

  it('Tailwind: a levelled spell gives 10 ft more and a free move; a cantrip doesn’t', () => {
    const { g, hero, foe } = fight({ rows: ['########', '#W...o.#', '########'] }, { rules: 23, party: { W: rec({ cls: 'S', path: 'thunderborn' }) } });
    const s = hero('Sorcerer');
    turnOf(g, s);
    const moves = s.movesLeft;
    g.attack(s, foe('o'), s.attacks[0]); // a cantrip
    expect(s.movesLeft).toBe(moves);
    expect(s.disengaged).toBe(false);
    turnOf(g, s);
    const r = g.castSpell(s, 'scorchingRay', foe('o'));
    expect(r.tailwind).toBe(true);
    expect(s.movesLeft).toBe(moves + 2);
    expect(s.disengaged).toBe(true);
  });

  it('Heart of the Storm: a levelled spell jolts each foe next to the level-6 sorcerer', () => {
    const { g, hero } = fight({ rows: ['########', '#.oW..o#', '########'] }, { party: { W: rec({ cls: 'S', level: 6, path: 'thunderborn' }) } });
    const s = hero('Sorcerer');
    const [near, far] = g.units.filter((u) => u.code === 'o').sort((a, b) => a.x - b.x);
    near.hp = near.maxHp = far.hp = far.maxHp = 200;
    turnOf(g, s);
    const r = g.castSpell(s, 'scorchingRay', far);
    expect(r.storm).toEqual([{ unit: near, damage: 3 }]);
    expect(near.hp).toBe(197);
  });

  it('Lone Knife: Sneak Attack without advantage or an ally when no other hero stands within 5 ft', () => {
    const { g, hero, foe } = fight({ rows: ['########', '#F..Ro.#', '########'] }, { party: { R: rec({ path: 'nightblade' }) } });
    const r = hero('Rogue');
    const orc = foe('o');
    expect(g.canSneak(r, orc, { mode: 'normal' })).toBe(true);
    expect(g.canSneak(r, orc, { mode: 'dis' })).toBe(false);
    hero('Fighter').x = 3;
    expect(g.canSneak(r, orc, { mode: 'normal' })).toBe(false);
    const plain = fight({ rows: ['########', '#F..Ro.#', '########'] });
    expect(plain.g.canSneak(plain.hero('Rogue'), plain.foe('o'), { mode: 'normal' })).toBe(false);
  });

  it('Cloak of Night: a level-6 Nightblade hides while seen if no foe is within 10 ft', () => {
    const { g, hero, foe } = fight({ rows: ['########', '#R....o#', '########'] }, { party: { R: rec({ level: 6, path: 'nightblade' }) } });
    const r = hero('Rogue');
    const orc = foe('o');
    orc.unaware = false;
    turnOf(g, r);
    expect(g.actionProblem(r, 'cunningHide')).toBeNull();
    orc.x = 3;
    expect(g.actionProblem(r, 'cunningHide')).toMatch(/watching/);
  });
});

describe('Lantern, Vigil, Dirges and Roots', () => {
  it('Lantern Burst: once a fight, 5 Lay on Hands sear undead and shadows within 10 ft and may blind them', () => {
    const { g, hero, foe, dice } = fight({ rows: ['#########', '#Fsp...s#', '#########'] }, { party: { F: rec({ cls: 'P', path: 'lantern' }) } });
    const p = hero('Paladin');
    const [near, far] = g.units.filter((u) => u.code === 's').sort((a, b) => a.x - b.x);
    const shade = foe('p');
    for (const u of [near, far, shade]) u.hp = u.maxHp = 200;
    turnOf(g, p);
    expect(g.actionProblem(p, 'lanternBurst')).toBeNull();
    dice.r = 0.1; // 2d6 = 2, and every save fails
    const r = g.doAction(p, 'lanternBurst');
    expect(r.saves.map((s) => s.unit)).toEqual([near, shade]);
    expect(near.hp).toBe(198);
    expect(shade.hp).toBe(196); // radiant burns a shadow twice over
    expect(far.hp).toBe(200);
    expect(g.has(near, 'blinded') && g.has(shade, 'blinded')).toBe(true);
    expect(p.layOnHands).toBe(10);
    expect(g.attackMods(near, p, near.attacks[0]).dis).toContain('blinded');
    expect(g.attackMods(p, near, p.attacks[0]).adv).toContain('target blinded');
    turnOf(g, p);
    expect(g.actionProblem(p, 'lanternBurst')).toMatch(/Already used/);
    const plain = fight({ rows: ['#########', '#Fsp...s#', '#########'] }, { party: { F: rec({ cls: 'P' }) } });
    expect(plain.g.actionProblem(plain.hero('Paladin'), 'lanternBurst')).toBe('Unknown action');
  });

  it('Lantern Burst needs 5 Lay on Hands and an undead within 10 ft', () => {
    const { g, hero } = fight({ rows: ['#########', '#F....os#', '#########'] }, { party: { F: rec({ cls: 'P', path: 'lantern' }) } });
    const p = hero('Paladin');
    turnOf(g, p);
    expect(g.actionProblem(p, 'lanternBurst')).toMatch(/No undead/);
    g.units.find((u) => u.code === 's').x = 2;
    p.layOnHands = 4;
    expect(g.actionProblem(p, 'lanternBurst')).toMatch(/Lay on Hands/);
  });

  it('Lantern Aura: allies within 10 ft of a level-7 paladin can’t be frightened, and undead attack them at disadvantage', () => {
    const { g, hero, foe } = fight({ rows: ['##########', '#FWs....o#', '##########'] }, { party: { F: rec({ cls: 'P', level: 7, path: 'lantern' }) } });
    const w = hero('Wizard');
    const skel = foe('s');
    const orc = foe('o');
    g.addCondition(w, 'frightened', { turns: 1, by: skel });
    expect(g.has(w, 'frightened')).toBe(false);
    expect(g.attackMods(skel, w, skel.attacks[0]).dis).toContain('lantern');
    expect(g.attackMods(orc, w, orc.attacks[0]).dis).not.toContain('lantern');
    w.x = 6;
    g.addCondition(w, 'frightened', { turns: 1, by: skel });
    expect(g.has(w, 'frightened')).toBe(true);
    expect(g.attackMods(skel, w, skel.attacks[0]).dis).not.toContain('lantern');
  });

  it('Keep Watch: once a fight, an ally within 30 ft who would drop stays on 1 HP', () => {
    const { g, hero, foe, dice } = fight({ rows: ['########', '#C.Fo..#', '########'] }, { party: { C: rec({ path: 'vigil' }) } });
    const f = hero('Fighter');
    const orc = foe('o');
    turnOf(g, orc);
    f.hp = 1;
    dice.r = 0.9;
    const events = [];
    g.on?.('ward', (e) => events.push(e));
    g.attack(orc, f, orc.attacks[0]);
    expect(f.hp).toBe(1);
    turnOf(g, orc);
    g.attack(orc, f, orc.attacks[0]);
    expect(f.hp).toBe(0);
    const plain = fight({ rows: ['########', '#C.Fo..#', '########'] });
    const pf = plain.hero('Fighter');
    turnOf(plain.g, plain.foe('o'));
    pf.hp = 1;
    plain.dice.r = 0.9;
    plain.g.attack(plain.foe('o'), pf, plain.foe('o').attacks[0]);
    expect(pf.hp).toBe(0);
  });

  it('Cleansing Light: a level-6 Vigil cleric’s healing ends frightened and poisoned', () => {
    const { g, hero, foe } = fight({ rows: ['########', '#C.F..o#', '########'] }, { party: { C: rec({ level: 6, path: 'vigil' }) } });
    const c = hero('Cleric');
    const f = hero('Fighter');
    f.hp = 5;
    g.addCondition(f, 'frightened', { turns: 2, by: foe('o') });
    g.addCondition(f, 'poisoned', { turns: 2 });
    turnOf(g, c);
    const r = g.castSpell(c, 'healingWord', f);
    expect(r.cleansed).toEqual(['frightened', 'poisoned']);
    expect(g.has(f, 'frightened') || g.has(f, 'poisoned')).toBe(false);
    const low = fight({ rows: ['########', '#C.F..o#', '########'] }, { party: { C: rec({ path: 'vigil' }) } });
    const lf = low.hero('Fighter');
    lf.hp = 5;
    low.g.addCondition(lf, 'poisoned', { turns: 2 });
    turnOf(low.g, low.hero('Cleric'));
    low.g.castSpell(low.hero('Cleric'), 'healingWord', lf);
    expect(low.g.has(lf, 'poisoned')).toBe(true);
  });

  it('Mocking Dirge: a failed save against Vicious Mockery also frightens the foe of the bard', () => {
    const { g, hero, foe, dice } = fight({ rows: ['########', '#C...o.#', '########'] }, { party: { C: rec({ cls: 'B', path: 'dirges' }) } });
    const b = hero('Bard');
    const orc = foe('o');
    orc.hp = orc.maxHp = 200;
    turnOf(g, b);
    dice.r = 0.1;
    g.castSpell(b, 'viciousMockery', orc);
    expect(g.has(orc, 'mocked')).toBe(true);
    expect(orc.conditions.frightened?.by).toBe(b);
    const plain = fight({ rows: ['########', '#C...o.#', '########'] }, { party: { C: rec({ cls: 'B' }) } });
    plain.foe('o').hp = plain.foe('o').maxHp = 200;
    turnOf(plain.g, plain.hero('Bard'));
    plain.dice.r = 0.1;
    plain.g.castSpell(plain.hero('Bard'), 'viciousMockery', plain.foe('o'));
    expect(plain.g.has(plain.foe('o'), 'frightened')).toBe(false);
  });

  it('Dirge of Ruin: a foe slain within 30 ft of a level-6 Dirges bard tests the morale of its friends who see it', () => {
    const rows = ['#########', '#C..o.gg#', '#########'];
    const { g, hero, foe, dice } = fight({ rows }, { party: { C: rec({ cls: 'B', level: 6, path: 'dirges' }) } });
    const gobs = g.units.filter((u) => u.code === 'g');
    dice.r = 0.1;
    g.applyDamage(foe('o'), 999, hero('Bard'));
    expect(gobs.every((u) => u.routed)).toBe(true);
    const low = fight({ rows }, { party: { C: rec({ cls: 'B', path: 'dirges' }) } });
    low.dice.r = 0.1;
    low.g.applyDamage(low.foe('o'), 999, low.hero('Bard'));
    expect(low.g.units.filter((u) => u.code === 'g').some((u) => u.routed)).toBe(false);
  });

  it('Biting Roots: Entangle’s roots bite at the start of each held turn and hold a turn longer', () => {
    const rows = ['#########', '#C....o.#', '#########'];
    const { g, hero, foe, dice } = fight({ rows }, { party: { C: rec({ cls: 'D', path: 'roots' }) } });
    const d = hero('Druid');
    const orc = foe('o');
    orc.hp = orc.maxHp = 200;
    turnOf(g, d);
    dice.r = 0.1;
    g.castSpell(d, 'entangle', { x: orc.x, z: orc.z });
    expect(g.has(orc, 'restrained')).toBe(true);
    turnOf(g, orc);
    expect(orc.hp).toBe(199); // 1d6 at 0.1
    g.endTurn();
    expect(g.has(orc, 'restrained')).toBe(true);
    const plain = fight({ rows }, { party: { C: rec({ cls: 'D' }) } });
    const po = plain.foe('o');
    po.hp = po.maxHp = 200;
    turnOf(plain.g, plain.hero('Druid'));
    plain.dice.r = 0.1;
    plain.g.castSpell(plain.hero('Druid'), 'entangle', { x: po.x, z: po.z });
    turnOf(plain.g, po);
    expect(po.hp).toBe(200);
    plain.g.endTurn();
    expect(plain.g.has(po, 'restrained')).toBe(false);
  });

  it('Barkskin: a level-6 Roots druid’s AC is never below 16', () => {
    const rows = ['######', '#C..o#', '######'];
    const six = fight({ rows }, { party: { C: rec({ cls: 'D', level: 6, path: 'roots' }) } });
    const plain = fight({ rows }, { party: { C: rec({ cls: 'D', level: 6 }) } });
    expect(plain.g.acOf(plain.hero('Druid'))).toBeLessThan(16);
    expect(six.g.acOf(six.hero('Druid'))).toBe(16);
  });
});

describe('Trapper', () => {
  const rows = ['##########', '#R......o#', '##########'];
  it('Snare: twice a fight, a bonus action rigs a snare beside the ranger that holds the first foe in', () => {
    const { g, hero, foe, dice } = fight({ rows }, { party: { R: rec({ cls: 'A', level: 5, path: 'trapper' }) } });
    const r = hero('Ranger');
    const orc = foe('o');
    turnOf(g, r);
    expect(g.snareProblem(r, 3, 1)).toMatch(/next to you/);
    const s = g.setSnare(r, 2, 1);
    expect(s.ok).toBe(true);
    expect(r.bonusUsed).toBe(true);
    expect(g.snareProblem(r, 1, 2)).toMatch(/Bonus action/);
    turnOf(g, orc);
    const m = g.move(orc, 2, 1);
    expect(m.steps.find((st) => st.type === 'trap')?.result.snare).toBe(true);
    expect([orc.x, orc.z]).toEqual([2, 1]);
    expect(orc.conditions.restrained?.by).toBe(r);
    dice.r = 0.1;
    g.endTurn(); // a failed STR save: still held
    expect(g.has(orc, 'restrained')).toBe(true);
    turnOf(g, orc);
    expect(orc.movesLeft).toBe(0);
    dice.r = 0.95;
    g.endTurn();
    expect(g.has(orc, 'restrained')).toBe(false);
    turnOf(g, r);
    orc.x = 8;
    expect(g.setSnare(r, 2, 1).ok).toBe(true); // the old one is sprung: a fresh one in its place
    turnOf(g, r);
    expect(g.snareProblem(r, 1, 2)).toMatch(/No snares/);
    r.snares = 0;
    g.grid.traps.set('2,1', { x: 2, z: 1, pit: true, sprung: true, revealed: true });
    expect(g.snareProblem(r, 2, 1)).toMatch(/free/); // an open pit stays a pit
  });

  it('a hero walks over a snare, and only a Trapper of level 5 sets one', () => {
    const { g, hero } = fight({ rows: ['##########', '#RF.....o#', '##########'] }, { party: { R: rec({ cls: 'A', level: 5, path: 'trapper' }) } });
    const r = hero('Ranger');
    const f = hero('Fighter');
    turnOf(g, r);
    expect(g.snareProblem(r, 2, 1)).toMatch(/free/); // the fighter stands there
    f.x = 3;
    turnOf(g, r);
    expect(g.setSnare(r, 2, 1).ok).toBe(true);
    turnOf(g, f);
    g.move(f, 2, 1);
    expect(f.x).toBe(2);
    expect(g.has(f, 'restrained')).toBe(false);
    const low = fight({ rows }, { party: { R: rec({ cls: 'A', level: 3, path: 'trapper' }) } });
    turnOf(low.g, low.hero('Ranger'));
    expect(low.g.snareProblem(low.hero('Ranger'), 2, 1)).toMatch(/snare/i);
  });

  it('Net: once a turn, a hit within 15 ft restrains a Large or smaller foe; a level-6 Trapper’s snares are DC +2', () => {
    const { g, hero, foe, dice } = fight({ rows: ['##########', '#R..o....#', '##########'] }, { party: { R: rec({ cls: 'A', level: 6, path: 'trapper' }) } });
    const r = hero('Ranger');
    const orc = foe('o');
    const net = r.attacks.find((a) => a.net);
    expect(net).toBeTruthy();
    turnOf(g, r);
    dice.r = 0.9;
    const hp = orc.hp;
    const res = g.attack(r, orc, net);
    expect(res.hit).toBe(true);
    expect(res.netted).toBe(true);
    expect(orc.hp).toBe(hp);
    expect(orc.conditions.restrained?.by).toBe(r);
    r.actionUsed = false;
    r.attacksLeft = 2;
    expect(g.attackProblem(r, orc, net)).toMatch(/once a turn/);
    g.removeCondition(orc, 'restrained');
    orc.huge = true;
    g.round++;
    turnOf(g, r);
    expect(g.attack(r, orc, net).netted).toBeFalsy();
    g.round++;
    turnOf(g, r);
    dice.r = 0.01; // a miss still spends the turn's net
    const miss = g.attack(r, orc, net);
    expect(miss.reason).toBeUndefined();
    expect(miss.hit).toBe(false);
    r.actionUsed = false;
    r.attacksLeft = 2;
    expect(g.attackProblem(r, orc, net)).toMatch(/once a turn/);
    expect(g.snareDC(r)).toBe(g.spellDC(r) + 2);
    const five = fight({ rows }, { party: { R: rec({ cls: 'A', level: 5, path: 'trapper' }) } });
    expect(five.g.snareDC(five.hero('Ranger'))).toBe(five.g.spellDC(five.hero('Ranger')));
  });
});

/**
 * Plays a fight from `seed`, each hero turn's commands from `orders(game, unit)` (then an end),
 * for `rounds` rounds, and returns the game and its command log.
 */
function playLog(room, opts, orders, rounds = 4) {
  const g = new Game(room, { senses: false, rng: seeded(7), ...opts });
  g.start();
  const log = [];
  while (!g.over && g.round <= rounds) {
    const u = g.current;
    if (u.team !== 'heroes' || u.servant) {
      for (const s of monsterTurn(g, u)) void s;
      g.endTurn();
      continue;
    }
    for (const cmd of [...orders(g, u), { type: 'end' }]) {
      const r = applyCommand(g, cmd);
      expect(r?.ok, `${cmd.type}: ${r?.reason}`).toBe(true);
      log.push(cmd);
      if (g.over || g.current !== u) break;
    }
  }
  return { g, log };
}

describe('replays with paths', () => {
  it('a fight with a snare replays to the same state', () => {
    const room = { rows: ['##########', '#R......o#', '##########'] };
    const opts = { party: { R: rec({ cls: 'A', level: 5, path: 'trapper' }) } };
    const { g, log } = playLog(room, opts, (game, u) => (u.cls === 'Ranger' && !u.snares ? [{ type: 'snare', x: 2, z: 1 }] : []));
    expect(log).toContainEqual({ type: 'snare', x: 2, z: 1 });
    expect(g.grid.traps.get('2,1')?.sprung).toBe(true);
    const again = new Game(room, { senses: false, rng: seeded(7), ...opts });
    expect(replayFight(again, log).ok).toBe(true);
    expect(fightCheck(again)).toBe(fightCheck(g));
  });
});

describe('Gravecaller', () => {
  const W6 = { party: { W: rec({ level: 6, path: 'gravecaller' }) } };
  it('Grim Harvest: a levelled spell that kills heals the wizard twice its level; undead feed nothing', () => {
    const { g, hero, foe } = fight({ rows: ['#########', '#W..o..s#', '#########'] }, { party: { W: rec({ path: 'gravecaller' }) } });
    const w = hero('Wizard');
    w.hp = 5;
    foe('o').hp = 1;
    turnOf(g, w);
    const r = g.castSpell(w, 'magicMissile', foe('o'));
    expect(foe('o').alive).toBe(false);
    expect(r.harvest).toBe(2);
    expect(w.hp).toBe(7);
    foe('s').hp = 1;
    turnOf(g, w);
    expect(g.castSpell(w, 'magicMissile', foe('s')).harvest).toBeFalsy();
    expect(w.hp).toBe(7);
  });

  it('Bone Servant: once a fight, a slain foe within 30 ft rises as a skeleton that fights for the wizard', () => {
    const { g, hero, foe } = fight({ rows: ['##########', '#W..o.g..#', '##########'] }, W6);
    const w = hero('Wizard');
    const orc = foe('o');
    const gob = foe('g');
    turnOf(g, w);
    expect(g.actionProblem(w, 'boneServant')).toMatch(/No remains/);
    g.applyDamage(orc, 999, w);
    expect(g.actionProblem(w, 'boneServant')).toBeNull();
    const r = g.doAction(w, 'boneServant');
    const s = r.risen;
    expect(s).toMatchObject({ code: 's', team: 'heroes', servant: true, x: 4, z: 1, alive: true });
    expect(r.corpse).toBe(orc);
    expect(g.order.indexOf(s)).toBe(g.order.indexOf(w) + 1);
    turnOf(g, w);
    expect(g.actionProblem(w, 'boneServant')).toMatch(/Already/);
    gob.x = 5;
    g.turn = g.order.indexOf(s);
    g.beginTurn();
    const steps = [...monsterTurn(g, s)];
    expect(steps.some(({ step }) => step.type === 'attack' && step.target === gob)).toBe(true);
    expect(Object.keys(g.partyState())).toEqual(['W']);
    g.applyDamage(w, w.hp, gob); // the wizard drops: the servant falls to dust
    expect(s.alive).toBe(false);
  });

  it('the servant never saves the fight on its own, nor takes a hero’s death saves', () => {
    const { g, hero, foe } = fight({ rows: ['##########', '#W%...o..#', '##########'] }, W6);
    const w = hero('Wizard');
    turnOf(g, w);
    const s = g.doAction(w, 'boneServant').risen;
    s.summonedBy = -1; // keep it standing past its master
    g.applyDamage(w, 999, foe('o'));
    expect(s.alive).toBe(true);
    expect(g.over).toBe('defeat');
    const two = fight({ rows: ['##########', '#W%...o..#', '##########'] }, W6);
    turnOf(two.g, two.hero('Wizard'));
    const s2 = two.g.doAction(two.hero('Wizard'), 'boneServant').risen;
    two.g.applyDamage(s2, 1, two.foe('o'));
    two.g.applyDamage(s2, 999, two.foe('o'));
    expect(s2.alive).toBe(false);
    expect(s2.dying).toBeFalsy();
  });

  it('a fight with a Bone Servant replays to the same state', () => {
    const room = { rows: ['###########', '#W%......o#', '###########'] };
    const { g, log } = playLog(room, W6, (game, u) => (u.cls === 'Wizard' && !u.servantUsed ? [{ type: 'action', id: 'boneServant' }] : []));
    expect(g.units.some((u) => u.servant)).toBe(true);
    const again = new Game(room, { senses: false, rng: seeded(7), ...W6 });
    expect(replayFight(again, log).ok).toBe(true);
    expect(fightCheck(again)).toBe(fightCheck(g));
  });
});

describe('every path passive is described', () => {
  it('has a PASSIVES line for each passive a path gives', async () => {
    const { PASSIVES } = await import('../src/game/abilities.js');
    const missing = [];
    for (const p of Object.values(PATHS)) for (const lv of Object.values(p.levels)) for (const id of lv.passives ?? []) if (!PASSIVES[id]) missing.push(id);
    expect(missing).toEqual([]);
  });
});
