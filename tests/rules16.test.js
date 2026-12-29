import { describe, it, expect } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { key } from '../src/game/grid.js';
import {
  newGauntlet, newBossRush, rerollDraft, enterOverdrive, draftOffers, applyDraftPick, afterGauntletRoom, gauntletScore, PACTS, GAUNTLET_ROOMS, BOSS_RUSH_ROOMS, GAUNTLET_RELICS,
} from '../src/game/gauntlet.js';
import { BASE_TRIMS, WEAPON_AURAS, CLOAK_PALETTES, isUnlocked } from '../src/game/cosmetics.js';
import { battleHighlights, highlightsHtml } from '../src/game/highlights.js';
import { tacticsFor } from '../src/game/tactics.js';
import { partySynergies } from '../src/game/synergies.js';
import { earned } from '../src/game/achievements.js';
import '../src/game/extraAchievements.js';

const ARENA = {
  id: 'test-arena',
  name: 'Test Arena',
  rows: [
    '############',
    '#F.W.R.C...#',
    '#..........#',
    '#..~~~~~~..#',
    '#..~g..g~..#',
    '#..~~~~~~..#',
    '#..B.K.....#',
    '#..........#',
    '############',
  ],
};

describe('RULES 16: Elemental Terrain Engine', () => {
  it('supports RULES 16+', () => {
    expect(RULES).toBeGreaterThanOrEqual(16);
  });

  it('Lightning + Water: electrifies connected water puddle under rules 16, not rules 15', () => {
    const g16 = new Game(ARENA, { rng: seeded(11), rules: 16 });
    const wiz = g16.units.find((u) => u.slot === 'W');
    const [g1, g2] = g16.units.filter((u) => u.team === 'monsters');
    // Place both goblins inside the connected water puddle
    g1.x = 4; g1.z = 3;
    g2.x = 7; g2.z = 3;
    const hpBefore = g2.hp;
    const events = [];
    g16.on('elemental', (e) => events.push(e));
    // Fire a lightning bolt down column 4 (hits water at (4,3) and g1, NOT g2 at (7,3))
    wiz.x = 4; wiz.z = 1;
    wiz.spells.push('lightningBolt');
    wiz.slots[3] = 2;
    g16.castSpell(wiz, 'lightningBolt', { x: 4, z: 5 });
    const elec = events.find((e) => e.kind === 'electrify');
    expect(elec).toBeTruthy();
    expect(elec.tiles.length).toBeGreaterThanOrEqual(6);
    expect(elec.saves.some((s) => s.unit.id === g2.id)).toBe(true);
    expect(g2.hp).toBeLessThan(hpBefore);

    // Rules 15 must NOT trigger elemental combos
    const g15 = new Game(ARENA, { rng: seeded(11), rules: 15 });
    const wiz15 = g15.units.find((u) => u.slot === 'W');
    const ev15 = [];
    g15.on('elemental', (e) => ev15.push(e));
    wiz15.x = 4; wiz15.z = 1;
    wiz15.spells.push('lightningBolt');
    wiz15.slots[3] = 2;
    g15.castSpell(wiz15, 'lightningBolt', { x: 4, z: 5 });
    expect(ev15.length).toBe(0);
  });

  it('Fire + Grease: ignites connected grease slick into blazing coals and deals fire damage', () => {
    const g = new Game(ARENA, { rng: seeded(22), rules: 16 });
    const wiz = g.units.find((u) => u.slot === 'W');
    const foe = g.units.find((u) => u.team === 'monsters');
    foe.x = 6; foe.z = 7; foe.hp = 40; foe.maxHp = 40;
    g.grease.set(key(5, 7), 13);
    g.grease.set(key(6, 7), 13);
    g.grease.set(key(7, 7), 13);
    const events = [];
    g.on('elemental', (e) => events.push(e));
    g.fireCombo(wiz, [{ x: 5, z: 7 }], []);
    expect(events.some((e) => e.kind === 'ignite')).toBe(true);
    expect(g.grease.size).toBe(0);
    expect(g.burningTiles().has(key(6, 7))).toBe(true);
    expect(foe.hp).toBeLessThan(40);
  });

  it('Fire + Web: burns away restrained condition and deals bonus fire damage', () => {
    const g = new Game(ARENA, { rng: seeded(33), rules: 16 });
    const wiz = g.units.find((u) => u.slot === 'W');
    const foe = g.units.find((u) => u.team === 'monsters');
    foe.hp = 30; foe.maxHp = 30;
    g.addCondition(foe, 'restrained', { turns: 2, by: wiz });
    const events = [];
    g.on('elemental', (e) => events.push(e));
    g.fireCombo(wiz, [{ x: foe.x, z: foe.z }], [foe]);
    expect(events.some((e) => e.kind === 'burnWeb')).toBe(true);
    expect(g.has(foe, 'restrained')).toBe(false);
    expect(foe.hp).toBeLessThan(30);
  });

  it('Cold + Water freezes into black ice, and Fire + Ice melts it back', () => {
    const g = new Game(ARENA, { rng: seeded(44), rules: 16 });
    const wiz = g.units.find((u) => u.slot === 'W');
    const tiles = [{ x: 3, z: 3 }, { x: 4, z: 3 }];
    g.freezeWater(wiz, tiles);
    expect(g.frozen.has(key(3, 3))).toBe(true);
    expect(g.frozen.has(key(4, 3))).toBe(true);
    g.fireCombo(wiz, [{ x: 3, z: 3 }], []);
    expect(g.frozen.has(key(3, 3))).toBe(false);
    expect(g.frozen.has(key(4, 3))).toBe(true);
  });

  it('Blast + Props: Fireball / Shatter shatters barrels and crates in the blast', () => {
    const g = new Game(ARENA, { rng: seeded(55), rules: 16 });
    const wiz = g.units.find((u) => u.slot === 'W');
    g.grid.props.set(key(5, 6), { x: 5, z: 6, kind: 'barrel', cover: 'half' });
    g.grid.props.set(key(6, 6), { x: 6, z: 6, kind: 'crate', cover: 'half' });
    const ev = g.blastProps(wiz, [{ x: 5, z: 6 }, { x: 6, z: 6 }]);
    expect(ev.props.length).toBe(2);
    expect(g.grid.props.has(key(5, 6))).toBe(false);
    expect(g.grid.props.has(key(6, 6))).toBe(false);
  });
});

describe('RULES 16: Draft Gauntlet & Cursed Pacts', () => {
  it('generates a 5-room gauntlet, deterministic 3-card drafts, and advances cleanly to victory', () => {
    let run = newGauntlet(12345);
    expect(run.rooms).toHaveLength(GAUNTLET_ROOMS);
    expect(run.phase).toBe('draft');

    const offersA = draftOffers(run);
    const offersB = draftOffers(run);
    expect(offersA).toHaveLength(3);
    expect(offersA.map((c) => c.id)).toEqual(offersB.map((c) => c.id));
    expect(offersA.some((c) => c.kind === 'pact')).toBe(true);

    // Pick the Cursed Pact card
    const pactCard = offersA.find((c) => c.kind === 'pact');
    run = applyDraftPick(run, pactCard);
    expect(run.phase).toBe('fight');
    expect(run.pacts).toContain(pactCard.pactId);

    // Clear all 5 rooms
    for (let i = 0; i < GAUNTLET_ROOMS; i++) {
      run = afterGauntletRoom(run, { won: true, rounds: 4, downed: 0, dmgTaken: 10 });
      if (i < GAUNTLET_ROOMS - 1) {
        expect(run.phase).toBe('draft');
        expect(run.party.F.level).toBe(4 + i);
        const nextOffers = draftOffers(run);
        run = applyDraftPick(run, nextOffers[0]);
      }
    }
    expect(run.phase).toBe('won');
    const score = gauntletScore(run);
    expect(score.mult).toBeGreaterThan(1);
    expect(score.total).toBeGreaterThan(score.base);
  });

  it('applies Cursed Pacts in combat under rules 16', () => {
    const base = new Game(ARENA, { rng: seeded(7), rules: 16 });
    const glass = new Game(ARENA, { rng: seeded(7), rules: 16, pacts: ['glassEdge'] });
    const fBase = base.units.find((u) => u.slot === 'F');
    const fGlass = glass.units.find((u) => u.slot === 'F');
    expect(glass.acOf(fGlass)).toBe(base.acOf(fBase) - 2);
    expect(glass.damageBonus(fGlass, fGlass.attacks[0])).toBe(base.damageBonus(fBase, fBase.attacks[0]) + 3);

    const iron = new Game(ARENA, { rng: seeded(7), rules: 16, pacts: ['ironShackles'] });
    const fIron = iron.units.find((u) => u.slot === 'F');
    expect(iron.acOf(fIron)).toBe(base.acOf(fBase) + 2);
    expect(fIron.speed).toBe(fBase.speed - 2);
    expect(fIron.immune).toContain('prone');

    const blood = new Game(ARENA, { rng: seeded(7), rules: 16, pacts: ['bloodPact'] });
    const wBase = base.units.find((u) => u.slot === 'W');
    const wBlood = blood.units.find((u) => u.slot === 'W');
    expect(blood.spellDC(wBlood)).toBe(base.spellDC(wBase) + 1);

    const berserk = new Game(ARENA, { rng: seeded(7), rules: 16, pacts: ['berserkVow'] });
    const fBerk = berserk.units.find((u) => u.slot === 'F');
    fBerk.hp = 10;
    const healed = berserk.heal(fBerk, 10, fBerk);
    expect(healed).toBe(5);
    expect(Object.keys(PACTS).length).toBe(10);
  });

  it('supports Draft Reroll, Boss Rush (6 bosses at Lv 5), new Cursed Pacts, and Hero Cosmetics', () => {
    // Draft reroll produces a fresh deterministic offer and decrements rerolls
    const run = newGauntlet(999);
    expect(run.rerolls).toBe(1);
    const before = draftOffers(run).map((c) => c.id);
    const rerolled = rerollDraft(run);
    expect(rerolled.rerolls).toBe(0);
    const after = draftOffers(rerolled).map((c) => c.id);
    expect(after).toHaveLength(3);
    expect(after).not.toEqual(before);

    // Boss Rush starts at Level 5 with all 6 Act bosses
    const rush = newBossRush(42);
    expect(rush.variant).toBe('bossRush');
    expect(rush.rooms).toEqual(BOSS_RUSH_ROOMS);
    expect(rush.party.F.level).toBe(5);

    // Volatile Corpses explodes on enemy death & Bloodlust heals + grants movement
    const g = new Game(ARENA, { rng: seeded(13), rules: 16, pacts: ['volatileCorpses', 'bloodlust', 'staticAura', 'glassCannon'] });
    const f = g.units.find((u) => u.slot === 'F');
    const [m1, m2] = g.units.filter((u) => u.team === 'monsters');
    expect(f.critRange).toBe(19);
    f.x = 5; f.z = 5; f.hp = 10; f.movesLeft = 0;
    m1.x = 6; m1.z = 5; m1.hp = 1;
    m2.x = 6; m2.z = 6; m2.hp = 30; m2.maxHp = 30;
    const evs = [];
    g.on('elemental', (e) => evs.push(e));
    g.applyDamage(m1, 5, f);
    expect(evs.some((e) => e.kind === 'corpseBlast')).toBe(true);
    expect(m2.hp).toBeLessThan(30);
    expect(f.movesLeft).toBe(2);

    // Storm Conduit zaps adjacent foes at hero turn start
    const m2Before = m2.hp;
    m2.x = 5; m2.z = 6;
    g.turnStarts(f);
    expect(evs.some((e) => e.kind === 'staticAura')).toBe(true);
    expect(m2.hp).toBe(m2Before - 3);

    // Hero Cosmetics unlocks
    expect(isUnlocked(BASE_TRIMS.obsidian, { ach: 0, wins: 0, gauntlet: false, gauntletClear: false })).toBe(true);
    expect(isUnlocked(BASE_TRIMS.astral, { ach: 0, wins: 0, gauntlet: false, gauntletClear: false })).toBe(false);
    expect(isUnlocked(BASE_TRIMS.astral, { ach: 0, wins: 0, gauntlet: true, gauntletClear: true })).toBe(true);
    expect(isUnlocked(WEAPON_AURAS.radiant, { ach: 0, wins: 1, gauntlet: false, gauntletClear: false })).toBe(true);
    expect(isUnlocked(CLOAK_PALETTES.royalGold, { ach: 0, wins: 0, gauntlet: false, gauntletClear: false })).toBe(true);
    expect(isUnlocked(CLOAK_PALETTES.frostborn, { ach: 0, wins: 0, gauntlet: false, gauntletClear: false })).toBe(false);
  });

  it('Oil Flasks coat a 3x3 flammable slick and Explosive Powder Kegs detonate for 3d6 fire', () => {
    const g = new Game(ARENA, { rng: seeded(77), rules: 16 });
    const f = g.units.find((u) => u.slot === 'F');
    const foe = g.units.find((u) => u.team === 'monsters');
    f.x = 5; f.z = 7; f.oils = 1;
    foe.x = 6; foe.z = 7; foe.hp = 40; foe.maxHp = 40;

    // Throw Oil Flask at (6,7) -> coats 3x3 grease slick
    const oilRes = g.throwOil(f, 6, 7);
    expect(oilRes.ok).toBe(true);
    expect(f.oils).toBe(0);
    expect(g.grease.has(key(6, 7))).toBe(true);
    expect(g.grease.size).toBeGreaterThanOrEqual(4);

    // Place an Explosive Powder Keg at (7,7) and detonate it with fire
    g.grid.props.set(key(7, 7), { x: 7, z: 7, kind: 'keg', cover: 'half' });
    const evs = [];
    g.on('elemental', (e) => evs.push(e));
    g.detonateKeg(f, 7, 7);
    expect(evs.some((e) => e.kind === 'kegBlast')).toBe(true);
    expect(evs.some((e) => e.kind === 'ignite')).toBe(true); // keg blast ignited the oil slick!
    expect(g.grid.props.has(key(7, 7))).toBe(false);
    expect(foe.hp).toBeLessThan(40);
  });

  it('computes Battle Highlights and unlocks Elemental & Gauntlet achievements', () => {
    const g = new Game(ARENA, { rng: seeded(5), rules: 16, pacts: ['bloodPact', 'glassEdge', 'vowOfGreed'] });
    const f = g.units.find((u) => u.slot === 'F');
    const c = g.units.find((u) => u.slot === 'C');
    g.stats[f.id] = { damage: 42, kills: 2, healing: 0, crits: 1, downed: 0 };
    g.stats[c.id] = { damage: 10, kills: 0, healing: 18, crits: 0, downed: 0 };
    const hl = battleHighlights(g, { combos: ['electrify', 'kegBlast'] });
    expect(hl.mvp?.name).toBe(f.name);
    expect(hl.healer?.name).toBe(c.name);
    expect(hl.combos).toHaveLength(2);
    expect(hl.pacts).toBe(3);
    expect(highlightsHtml(hl)).toContain('MVP');

    const roomAwards = earned('room', { game: g, node: 'crypt', feats: { combos: ['electrify', 'ignite', 'kegBlast', 'freeze'] } }, {});
    expect(roomAwards.map((a) => a.id)).toEqual(expect.arrayContaining(['electrify', 'ignite', 'keg-blast', 'freeze-melt']));

    const rushRun = { phase: 'won', variant: 'bossRush', pacts: ['bloodPact', 'glassEdge', 'vowOfGreed'] };
    const rushAwards = earned('gauntlet', { run: rushRun }, {});
    expect(rushAwards.map((a) => a.id)).toEqual(expect.arrayContaining(['boss-rush-win', 'cursed-victory']));
  });

  it('applies the 3 Elemental Synergy Relics (Stormcaller Rod, Tinderbox Charm, Cryo Lens)', () => {
    expect(Object.keys(GAUNTLET_RELICS)).toEqual(['stormRod', 'tinderbox', 'cryoLens']);

    // Tinderbox Charm grants +1 Oil Flask to every hero at fight start
    const gTinder = new Game(ARENA, { rng: seeded(9), rules: 16, relics: ['tinderbox'] });
    const f = gTinder.units.find((u) => u.slot === 'F');
    expect(f.oils).toBe(1);

    // Cryo Lens flood-fills connected water tiles on freezeWater and deals steam damage on melt
    const gCryo = new Game(ARENA, { rng: seeded(9), rules: 16, relics: ['cryoLens'] });
    const wiz = gCryo.units.find((u) => u.slot === 'W');
    const foe = gCryo.units.find((u) => u.team === 'monsters');
    const fr = gCryo.freezeWater(wiz, [{ x: 3, z: 3 }]);
    expect(fr.tiles.length).toBeGreaterThan(1); // flood-filled connected puddle
    foe.x = 3; foe.z = 3; foe.hp = 30; foe.maxHp = 30;
    gCryo.fireCombo(wiz, [{ x: 3, z: 3 }], []);
    expect(foe.hp).toBeLessThan(30); // Cryo Lens steam damage on melt

    // Stormcaller Rod rolls 3d6 (3 rolls) on electrified water
    const gRod = new Game(ARENA, { rng: seeded(9), rules: 16, relics: ['stormRod'] });
    const wizR = gRod.units.find((u) => u.slot === 'W');
    const foeR = gRod.units.find((u) => u.team === 'monsters');
    foeR.x = 7; foeR.z = 3; foeR.hp = 40; foeR.maxHp = 40;
    const ev = gRod.electrifyWater(wizR, [{ x: 3, z: 3 }]);
    expect(ev.roll.rolls).toHaveLength(3);
  });

  it('provides monster tactics, party combo synergies, and Overdrive Endless scaling', () => {
    // Monster tactics
    expect(tacticsFor({ team: 'monsters', code: 'p' })?.badges).toContain('☀ 2× Radiant');
    expect(tacticsFor({ team: 'heroes', code: 'F' })).toBeNull();

    // Party synergies
    const run = newGauntlet(321);
    run.party.W.level = 5;
    const syns = partySynergies(run.party, ['stormRod', 'tinderbox']);
    expect(syns.some((s) => s.id === 'ignite' && s.label.includes('Oil'))).toBe(true);
    expect(syns.some((s) => s.id === 'electrify' && s.label.includes('Stormcaller'))).toBe(true);

    // Overdrive Endless scaling
    let won = newGauntlet(555);
    won.cleared = 5;
    won.phase = 'won';
    const baseScore = gauntletScore(won);
    const od1 = enterOverdrive(won);
    expect(od1.overdrive).toBe(1);
    expect(od1.phase).toBe('draft');
    expect(od1.rooms).toHaveLength(6);
    expect(od1.party.F.level).toBe(8);
    expect(gauntletScore(od1).mult).toBeCloseTo(baseScore.mult + 0.5);
  });
});
