// Tests for RULES = 25: Interactive Crypt Choice Events, Secondary Callings,
// Crypt Nemesis System, and Daily Shared 3-Room Dungeon + Wordle-Style Result Card.

import { describe, it, expect, beforeEach } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { CRYPT_EVENTS, resolveEventChoice, consumePendingEventBoon } from '../src/game/cryptEvents.js';
import { CALLING_LIST } from '../src/game/callings.js';
import { encodeBuildCode, decodeBuildCode } from '../src/game/profiles.js';
import {
  spawnNemesisRival,
  applyNemesisToFight,
  promoteNemesisFromFight,
  claimNemesisVengeance,
  loadNemesisState,
} from '../src/game/nemesis.js';
import { dailyDungeonPlan, scoreDailyDungeon, formatDailyShareCard } from '../src/game/dailyDungeon.js';

const LAB = {
  id: 'rules25-lab',
  name: 'Rules 25 Lab',
  rows: [
    '###########',
    '#.F.W.R.C.#',
    '#..g...g..#',
    '#.........#',
    '#....h....#',
    '###########',
  ],
};

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => { map.clear(); },
  };
}

describe('RULES = 25: Crypt Events, Callings, Nemesis & Daily 3-Room Dungeon', () => {
  beforeEach(() => {
    globalThis.localStorage = makeMemoryStorage();
  });

  it('bumps RULES to 25', () => {
    expect(RULES).toBeGreaterThanOrEqual(25);
  });

  it('1. Interactive Crypt Choice Events resolve skill checks and apply boons at fight start', () => {
    expect(CRYPT_EVENTS).toHaveLength(6);
    const res = resolveEventChoice('whisperingMirror', 'arcana', null, () => 0.9);
    expect(res.ok).toBe(true);
    expect(res.check?.success).toBe(true);
    expect(res.outcome.boon?.tempHp).toBe(10);

    const boon = consumePendingEventBoon();
    expect(boon?.momentum).toBe(20);
    expect(consumePendingEventBoon()).toBeNull();

    const g = new Game(LAB, { rng: seeded(5), rules: 25, eventBoon: boon });
    const f = g.units.find((u) => u.slot === 'F');
    expect(f.tempHp).toBeGreaterThanOrEqual(10);
    expect(g.momentum).toBe(20);
  });

  it('2. Secondary Callings apply combat synergies and round-trip inside Build Codes', () => {
    expect(CALLING_LIST).toHaveLength(6);

    const g = new Game(LAB, {
      rng: seeded(11),
      rules: 25,
      callings: { F: 'spellblade', W: 'battleChanter', R: 'arcaneTrickster', C: 'runesmith' },
    });
    const gBase = new Game(LAB, { rng: seeded(11), rules: 25 });

    const f = g.units.find((u) => u.slot === 'F');
    const w = g.units.find((u) => u.slot === 'W');
    const r = g.units.find((u) => u.slot === 'R');
    const c = g.units.find((u) => u.slot === 'C');

    const fB = gBase.units.find((u) => u.slot === 'F');
    const cB = gBase.units.find((u) => u.slot === 'C');

    // Spellblade: +1 hit, +2 melee dmg, +6 tempHp
    expect(f.tempHp).toBeGreaterThanOrEqual(6);
    expect(g.toHitBonus(f, f.attacks[0])).toBe(gBase.toHitBonus(fB, fB.attacks[0]) + 1);
    expect(g.damageBonus(f, f.attacks[0])).toBe(gBase.damageBonus(fB, fB.attacks[0]) + 2);

    // Battle Chanter aura: adjacent Fighter gains +1 AC & +1 dmg
    w.x = f.x + 1;
    w.z = f.z;
    expect(g.acOf(f)).toBe(gBase.acOf(fB) + 1);
    expect(g.damageBonus(f, f.attacks[0])).toBe(gBase.damageBonus(fB, fB.attacks[0]) + 3);

    // Arcane Trickster: +1 coating charge & critRange 19
    expect(r.coatings).toBe(3);
    expect(r.critRange).toBe(19);

    // Runesmith: +1 AC, +8 tempHp, +2 Shove
    expect(c.tempHp).toBeGreaterThanOrEqual(8);
    expect(g.acOf(c)).toBe(gBase.acOf(cB) + 1);
    expect(g.shoveBonus(c)).toBe(gBase.shoveBonus(cB) + 2);

    // Shadow Priest heals 3 HP on kill
    const gSp = new Game(LAB, { rng: seeded(3), rules: 25, callings: { F: 'shadowPriest' } });
    const fSp = gSp.units.find((u) => u.slot === 'F');
    const gob = gSp.units.find((u) => u.code === 'g');
    fSp.hp = 10;
    gob.hp = 2;
    gSp.applyDamage(gob, 10, fSp);
    expect(fSp.hp).toBe(13);

    // Build Code round-trips callings cleanly
    const snap = { talents: {}, runes: {}, companion: null, callings: { F: 'spellblade', W: null, R: 'arcaneTrickster', C: null } };
    const code = encodeBuildCode(snap);
    expect(decodeBuildCode(code)?.callings).toEqual(snap.callings);
  });

  it('3. Crypt Nemesis System promotes killers, applies trait buffs, and awards vengeance on slay', () => {
    const g = new Game(LAB, { rng: seeded(7), rules: 25 });
    g.start();
    const fighter = g.units.find((u) => u.slot === 'F');
    const hob = g.units.find((u) => u.code === 'h');

    // Simulate a monster downing a hero
    g.blows.push({ round: 1, to: fighter.name, by: hob.name, byId: hob.id, down: true });
    const promo = promoteNemesisFromFight(g);
    expect(promo.promoted).toBe(true);
    expect(promo.nemesis.slainHero).toBe(fighter.name);

    // Force ironHide trait and inject into a fresh fight
    const rival = { ...promo.nemesis, traitId: 'ironHide' };
    const g2 = new Game(LAB, { rng: seeded(9), rules: 25 });
    g2.start();
    const hob2 = g2.units.find((u) => u.code === 'h');
    const baseAc = hob2.ac;
    const baseHp = hob2.maxHp;
    const injected = applyNemesisToFight(g2, rival);
    expect(injected).toBe(hob2);
    expect(hob2.name).toBe(rival.fullName);
    expect(hob2.ac).toBe(baseAc + 2);
    expect(hob2.maxHp).toBe(baseHp + 10);

    // Slaying emits nemesisSlain and claims bounty
    let slainEv = null;
    g2.on('nemesisSlain', (ev) => { slainEv = ev; });
    g2.applyDamage(hob2, 999, g2.units.find((u) => u.slot === 'F'));
    expect(slainEv?.nemesis.id).toBe(rival.id);

    const claim = claimNemesisVengeance(rival.id);
    expect(claim.ok).toBe(true);
    expect(claim.reward.gold).toBe(75);
    expect(loadNemesisState().active).toHaveLength(0);
    expect(loadNemesisState().slain).toHaveLength(1);
    expect(spawnNemesisRival('test-seed').fullName).toBeTruthy();
  });

  it('4. Daily Shared 3-Room Dungeon generates deterministic plans, scores & Wordle emoji card', () => {
    const p1 = dailyDungeonPlan('2026-12-30');
    const p2 = dailyDungeonPlan('2026-12-30');
    expect(p1).toEqual(p2);
    expect(p1.rooms).toHaveLength(3);
    expect(p1.mutators).toHaveLength(2);
    expect(p1.mutators[0].id).not.toBe(p1.mutators[1].id);

    const score = scoreDailyDungeon({
      roomsCleared: 3, totalRooms: 3, totalRounds: 10, hpPct: 80,
      assists: 2, wallBreaks: 1, overkills: 2, combos: 1,
    });
    expect(score).toBe(1500 + 210 + 240 + 80 + 50 + 90 + 60);

    const card = formatDailyShareCard({
      dateKey: p1.dateKey,
      mutators: p1.mutators,
      roomsCleared: 3,
      totalRooms: 3,
      totalRounds: 10,
      hpPct: 80,
      score,
      overkills: 2,
      assists: 2,
      wallBreaks: 1,
    });
    expect(card).toContain('Crypt Skirmish Daily #2026-12-30');
    expect(card).toContain('🟩🟩🟩');
    expect(card).toContain('🟦🟦🟦🟦⬜ 80%');
    expect(card).toContain(`Score: ${score} pts`);
  });

  it('5. Backward compatibility: RULES = 24 ignores callings, event boons, and Nemesis injection', () => {
    const g = new Game(LAB, {
      rng: seeded(5),
      rules: 24,
      callings: { F: 'spellblade' },
      eventBoon: { label: 'Test', tempHp: 20, momentum: 50 },
    });
    const f = g.units.find((u) => u.slot === 'F');
    expect(f.calling).toBeUndefined();
    expect(f.tempHp).toBe(0);
    expect(g.momentum).toBe(0);
    g.start();
    const rival = spawnNemesisRival('compat-seed');
    expect(applyNemesisToFight(g, rival)).toBeNull();
  });
});
